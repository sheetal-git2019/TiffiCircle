const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

function requireUser(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in to continue.');
  return request.auth.uid;
}

function requiredId(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpsError('invalid-argument', `${name} is required.`);
  return value.trim();
}

function optionalText(value, maxLength = 280) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new HttpsError('invalid-argument', 'Text must be a string.');
  return value.trim().slice(0, maxLength);
}

function pickupWindowIsClosed(listing) {
  if (!listing.availableUntil) return false;
  const date = listing.availableUntil.toDate ? listing.availableUntil.toDate() : new Date(listing.availableUntil);
  return !Number.isNaN(date.getTime()) && date <= new Date();
}

function bookingTypeFor(listing) {
  return listing.listingMode === 'exchange' ? 'exchange' : listing.listingMode === 'free' ? 'free' : 'sale';
}

exports.createBooking = onCall(async (request) => {
  const seekerId = requireUser(request);
  const listingId = requiredId(request.data?.listingId, 'listingId');
  const exchangeOffer = optionalText(request.data?.exchangeOffer);
  const listingRef = db.collection('listings').doc(listingId);
  const bookingRef = db.collection('bookings').doc();
  const notificationRef = db.collection('notifications').doc();

  await db.runTransaction(async (transaction) => {
    const listingSnapshot = await transaction.get(listingRef);
    if (!listingSnapshot.exists) throw new HttpsError('not-found', 'This meal is no longer available.');
    const listing = listingSnapshot.data();
    if (listing.sharerId === seekerId) throw new HttpsError('permission-denied', 'You cannot request your own meal.');
    if (Number(listing.qtyAvailable) < 1) throw new HttpsError('failed-precondition', 'All portions have been claimed.');
    if (pickupWindowIsClosed(listing)) throw new HttpsError('failed-precondition', 'This meal’s pickup window has closed.');
    const bookingType = bookingTypeFor(listing);
    if (bookingType === 'exchange' && !exchangeOffer) throw new HttpsError('invalid-argument', 'Please describe your exchange offer.');
    transaction.set(bookingRef, {
      listingId, seekerId, sharerId: listing.sharerId, bookingType, exchangeOffer,
      status: 'requested', requestedAt: FieldValue.serverTimestamp()
    });
    transaction.set(notificationRef, {
      userId: listing.sharerId, type: 'booking_requested',
      payload: { bookingId: bookingRef.id, title: listing.title || 'Meal request' },
      read: false, createdAt: FieldValue.serverTimestamp()
    });
  });
  return { bookingId: bookingRef.id };
});

exports.respondToBooking = onCall(async (request) => {
  const sharerId = requireUser(request);
  const bookingId = requiredId(request.data?.bookingId, 'bookingId');
  const status = request.data?.status;
  if (!['confirmed', 'rejected'].includes(status)) throw new HttpsError('invalid-argument', 'Choose confirmed or rejected.');
  const bookingRef = db.collection('bookings').doc(bookingId);
  const notificationRef = db.collection('notifications').doc();

  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists) throw new HttpsError('not-found', 'Booking not found.');
    const booking = bookingSnapshot.data();
    if (booking.sharerId !== sharerId) throw new HttpsError('permission-denied', 'Only the meal sharer can respond.');
    if (booking.status !== 'requested') throw new HttpsError('failed-precondition', 'This booking has already been handled.');
    const update = { status, updatedAt: FieldValue.serverTimestamp() };
    if (status === 'confirmed') {
      const listingRef = db.collection('listings').doc(booking.listingId);
      const listingSnapshot = await transaction.get(listingRef);
      if (!listingSnapshot.exists || Number(listingSnapshot.data().qtyAvailable) < 1) throw new HttpsError('failed-precondition', 'No portions remain to confirm this booking.');
      update.confirmedAt = FieldValue.serverTimestamp();
      transaction.update(listingRef, { qtyAvailable: FieldValue.increment(-1), updatedAt: FieldValue.serverTimestamp() });
    }
    transaction.update(bookingRef, update);
    transaction.set(notificationRef, {
      userId: booking.seekerId, type: status === 'confirmed' ? 'booking_confirmed' : 'booking_rejected',
      payload: { bookingId }, read: false, createdAt: FieldValue.serverTimestamp()
    });
  });
  return { bookingId, status };
});

exports.markBookingCollected = onCall(async (request) => {
  const seekerId = requireUser(request);
  const bookingId = requiredId(request.data?.bookingId, 'bookingId');
  const bookingRef = db.collection('bookings').doc(bookingId);
  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists) throw new HttpsError('not-found', 'Booking not found.');
    const booking = bookingSnapshot.data();
    if (booking.seekerId !== seekerId) throw new HttpsError('permission-denied', 'Only the requester can mark collection.');
    if (booking.status !== 'confirmed') throw new HttpsError('failed-precondition', 'Only confirmed bookings can be collected.');
    transaction.update(bookingRef, { status: 'collected', collectedAt: FieldValue.serverTimestamp() });
  });
  return { bookingId, status: 'collected' };
});

exports.createReview = onCall(async (request) => {
  const seekerId = requireUser(request);
  const bookingId = requiredId(request.data?.bookingId, 'bookingId');
  const rating = Number(request.data?.rating);
  const comment = optionalText(request.data?.comment, 500);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpsError('invalid-argument', 'Rating must be from 1 to 5.');
  if (!comment) throw new HttpsError('invalid-argument', 'Please add a short review.');
  const bookingRef = db.collection('bookings').doc(bookingId);
  const reviewRef = db.collection('reviews').doc(bookingId);

  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    const existingReview = await transaction.get(reviewRef);
    if (!bookingSnapshot.exists) throw new HttpsError('not-found', 'Booking not found.');
    const booking = bookingSnapshot.data();
    if (booking.seekerId !== seekerId || booking.status !== 'collected') throw new HttpsError('permission-denied', 'Only the seeker of a collected booking can review it.');
    if (existingReview.exists) throw new HttpsError('already-exists', 'A review already exists for this booking.');
    const sharerRef = db.collection('users').doc(booking.sharerId);
    const sharerSnapshot = await transaction.get(sharerRef);
    if (!sharerSnapshot.exists) throw new HttpsError('failed-precondition', 'The sharer profile is unavailable.');
    const sharer = sharerSnapshot.data();
    const reviewCount = Number(sharer.reviewCount || 0) + 1;
    const ratingTotal = Number(sharer.ratingTotal || 0) + rating;
    const trustScore = Math.round((ratingTotal / reviewCount) * 10) / 10;
    transaction.set(reviewRef, { bookingId, seekerId, sharerId: booking.sharerId, rating, comment, createdAt: FieldValue.serverTimestamp() });
    transaction.update(sharerRef, { reviewCount, ratingTotal, trustScore, updatedAt: FieldValue.serverTimestamp() });
  });
  return { bookingId, created: true };
});

exports.deleteListing = onCall(async (request) => {
  const sharerId = requireUser(request);
  const listingId = requiredId(request.data?.listingId, 'listingId');
  const listingRef = db.collection('listings').doc(listingId);
  const bookingQuery = db.collection('bookings').where('listingId', '==', listingId).limit(1);
  await db.runTransaction(async (transaction) => {
    const listingSnapshot = await transaction.get(listingRef);
    const bookingSnapshot = await transaction.get(bookingQuery);
    if (!listingSnapshot.exists) throw new HttpsError('not-found', 'Meal not found.');
    if (listingSnapshot.data().sharerId !== sharerId) throw new HttpsError('permission-denied', 'Only the meal sharer can delete it.');
    if (!bookingSnapshot.empty) throw new HttpsError('failed-precondition', 'Meals with booking requests cannot be deleted.');
    transaction.delete(listingRef);
  });
  return { listingId, deleted: true };
});
