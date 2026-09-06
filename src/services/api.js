import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, firebaseEnabled, functions, storage } from './firebase';
import { demoListings, demoUsers } from '../seed/demoData';

const STORE_KEY = 'tiffi-circle-demo-v1';
const clone = (item) => JSON.parse(JSON.stringify(item));
const now = () => new Date().toISOString();
const id = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const created = (item) => ({ ...item, createdAt: item.createdAt || now() });
const fromSnapshot = (snapshot) => ({ id: snapshot.id, ...snapshot.data(), createdAt: snapshot.data().createdAt?.toDate?.()?.toISOString?.() || snapshot.data().createdAt });
const toDataUrl = (file) => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });

function localState() {
  const saved = localStorage.getItem(STORE_KEY);
  if (saved) return JSON.parse(saved);
  const state = { users: demoUsers.map(created), listings: demoListings.map(created), bookings: [], reviews: [], notifications: [] };
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  return state;
}
function saveLocal(state) { localStorage.setItem(STORE_KEY, JSON.stringify(state)); window.dispatchEvent(new Event('tiffi-data')); }
function updateLocal(type, itemId, changes) { const state = localState(); const item = state[type].find((row) => row.id === itemId); Object.assign(item, changes); saveLocal(state); return clone(item); }
function listenLocal(getter, callback) { callback(getter()); const handler = () => callback(getter()); window.addEventListener('tiffi-data', handler); return () => window.removeEventListener('tiffi-data', handler); }

export const api = {
  isDemo: !firebaseEnabled,
  subscribeAuth(callback) {
    if (firebaseEnabled) return onAuthStateChanged(auth, callback);
    callback(JSON.parse(localStorage.getItem('tiffi-current-user') || 'null'));
    const handler = () => callback(JSON.parse(localStorage.getItem('tiffi-current-user') || 'null'));
    window.addEventListener('tiffi-auth', handler); return () => window.removeEventListener('tiffi-auth', handler);
  },
  async signIn(email, password) {
    if (firebaseEnabled) return signInWithEmailAndPassword(auth, email, password);
    const profile = localState().users.find((user) => user.email === email) || localState().users.find((user) => user.id === 'seeker-ria');
    const user = { uid: profile.id, email: profile.email, displayName: profile.name };
    localStorage.setItem('tiffi-current-user', JSON.stringify(user)); window.dispatchEvent(new Event('tiffi-auth')); return { user };
  },
  async signUp(email, password) {
    if (firebaseEnabled) return createUserWithEmailAndPassword(auth, email, password);
    const user = { uid: id('user'), email, displayName: '' };
    localStorage.setItem('tiffi-current-user', JSON.stringify(user)); window.dispatchEvent(new Event('tiffi-auth')); return { user };
  },
  async signOut() { if (firebaseEnabled) return signOut(auth); localStorage.removeItem('tiffi-current-user'); window.dispatchEvent(new Event('tiffi-auth')); },
  async getProfile(userId) {
    if (firebaseEnabled) { const snapshot = await getDoc(doc(db, 'users', userId)); return snapshot.exists() ? fromSnapshot(snapshot) : null; }
    return clone(localState().users.find((user) => user.id === userId) || null);
  },
  async saveProfile(profile) {
    const data = { ...profile, trustScore: profile.trustScore || 0, updatedAt: firebaseEnabled ? serverTimestamp() : now() };
    if (firebaseEnabled) { await setDoc(doc(db, 'users', profile.id), data, { merge: true }); return { ...profile, ...data }; }
    const state = localState(); const index = state.users.findIndex((user) => user.id === profile.id); if (index >= 0) state.users[index] = { ...state.users[index], ...data }; else state.users.push(data); saveLocal(state); return clone(data);
  },
  async uploadFssaiCertificate(userId, file) {
    if (firebaseEnabled) { const certificateRef = ref(storage, `fssai-certificates/${userId}/${Date.now()}-${file.name}`); await uploadBytes(certificateRef, file); return getDownloadURL(certificateRef); }
    return toDataUrl(file);
  },
  subscribeListings(callback) {
    if (firebaseEnabled) return onSnapshot(query(collection(db, 'listings'), orderBy('createdAt', 'desc')), (snapshot) => callback(snapshot.docs.map(fromSnapshot)));
    return listenLocal(() => localState().listings.map(clone), callback);
  },
  async getListing(listingId) {
    if (firebaseEnabled) { const snapshot = await getDoc(doc(db, 'listings', listingId)); return snapshot.exists() ? fromSnapshot(snapshot) : null; }
    return clone(localState().listings.find((listing) => listing.id === listingId) || null);
  },
  async createListing(listing, image) {
    let imageUrl = '';
    if (image && firebaseEnabled) { const imageRef = ref(storage, `listing-images/${listing.sharerId}/${Date.now()}-${image.name}`); await uploadBytes(imageRef, image); imageUrl = await getDownloadURL(imageRef); }
    // Local demo mode keeps small image data in browser storage so the photo remains visible after refresh.
    if (image && !firebaseEnabled) imageUrl = await toDataUrl(image);
    const data = { ...listing, imageUrl, qtyAvailable: Number(listing.qtyAvailable), createdAt: firebaseEnabled ? serverTimestamp() : now() };
    if (firebaseEnabled) { const result = await addDoc(collection(db, 'listings'), data); return { id: result.id, ...data }; }
    const state = localState(); const result = { id: id('meal'), ...data }; state.listings.unshift(result); saveLocal(state); return clone(result);
  },
  async updateListing(listingId, changes, image) {
    let imageUrl = changes.imageUrl;
    if (image && firebaseEnabled) { const imageRef = ref(storage, `listing-images/${changes.sharerId}/${Date.now()}-${image.name}`); await uploadBytes(imageRef, image); imageUrl = await getDownloadURL(imageRef); }
    if (image && !firebaseEnabled) imageUrl = await toDataUrl(image);
    const data = { ...changes, imageUrl, qtyAvailable: Number(changes.qtyAvailable), updatedAt: firebaseEnabled ? serverTimestamp() : now() };
    if (firebaseEnabled) { await updateDoc(doc(db, 'listings', listingId), data); return { id: listingId, ...data }; }
    return updateLocal('listings', listingId, data);
  },
  async canDeleteListing(listingId, sharerId) {
    if (firebaseEnabled) { const bookings = await getDocs(query(collection(db, 'bookings'), where('listingId', '==', listingId), where('sharerId', '==', sharerId))); return bookings.empty; }
    return !localState().bookings.some((booking) => booking.listingId === listingId && booking.sharerId === sharerId);
  },
  async deleteListing(listingId, sharerId) {
    // Recheck at deletion time so an edit screen left open cannot remove a newly requested meal.
    if (!await api.canDeleteListing(listingId, sharerId)) throw new Error('This meal already has a booking request.');
    if (firebaseEnabled) return (await httpsCallable(functions, 'deleteListing')({ listingId })).data;
    const state = localState(); state.listings = state.listings.filter((listing) => listing.id !== listingId); saveLocal(state);
  },
  subscribeBookings(userId, callback) {
    if (firebaseEnabled) {
      // Merge the two role-specific streams because Firestore has no OR query compatible with all older SDKs.
      const received = { seeker: [], sharer: [] }; const publish = () => callback([...received.seeker, ...received.sharer].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i));
      const a = onSnapshot(query(collection(db, 'bookings'), where('seekerId', '==', userId)), (s) => { received.seeker = s.docs.map(fromSnapshot); publish(); });
      const b = onSnapshot(query(collection(db, 'bookings'), where('sharerId', '==', userId)), (s) => { received.sharer = s.docs.map(fromSnapshot); publish(); });
      return () => { a(); b(); };
    }
    return listenLocal(() => localState().bookings.filter((b) => b.seekerId === userId || b.sharerId === userId).map(clone), callback);
  },
  async createBooking({ listing, seekerId, exchangeOffer = '' }) {
    if (listing.availableUntil && new Date(listing.availableUntil) <= new Date()) throw new Error('This meal’s pickup window has closed.');
    if (firebaseEnabled) return (await httpsCallable(functions, 'createBooking')({ listingId: listing.id, exchangeOffer })).data;
    const bookingType = listing.listingMode === 'exchange' ? 'exchange' : listing.listingMode === 'free' ? 'free' : 'sale';
    const data = { listingId: listing.id, seekerId, sharerId: listing.sharerId, bookingType, exchangeOffer: exchangeOffer.trim(), status: 'requested', requestedAt: firebaseEnabled ? serverTimestamp() : now() };
    const state = localState(); const booking = { id: id('booking'), ...data }; state.bookings.push(booking); state.notifications.unshift(created({ id: id('notice'), userId: listing.sharerId, type: 'booking_requested', payload: { bookingId: booking.id, title: listing.title }, read: false })); saveLocal(state); return clone(booking);
  },
  async updateBooking(booking, status) {
    if (firebaseEnabled) {
      if (status === 'confirmed' || status === 'rejected') return (await httpsCallable(functions, 'respondToBooking')({ bookingId: booking.id, status })).data;
      if (status === 'collected') return (await httpsCallable(functions, 'markBookingCollected')({ bookingId: booking.id })).data;
      throw new Error('That booking update is not allowed.');
    }
    const timestampField = status === 'confirmed' ? 'confirmedAt' : status === 'collected' ? 'collectedAt' : 'updatedAt';
    const changes = { status, [timestampField]: firebaseEnabled ? serverTimestamp() : now() };
    updateLocal('bookings', booking.id, changes);
    if (status === 'confirmed') {
      const listing = await api.getListing(booking.listingId);
      if (listing) { const qtyAvailable = Math.max(0, listing.qtyAvailable - 1); if (firebaseEnabled) await updateDoc(doc(db, 'listings', listing.id), { qtyAvailable }); else updateLocal('listings', listing.id, { qtyAvailable }); }
      await api.createNotification(booking.seekerId, 'booking_confirmed', { bookingId: booking.id });
    }
    if (status === 'rejected') await api.createNotification(booking.seekerId, 'booking_rejected', { bookingId: booking.id });
  },
  async createReview(review) {
    if (firebaseEnabled) return (await httpsCallable(functions, 'createReview')({ bookingId: review.bookingId, rating: review.rating, comment: review.comment })).data;
    const data = { ...review, rating: Number(review.rating), createdAt: firebaseEnabled ? serverTimestamp() : now() };
    { const state = localState(); state.reviews.push({ id: id('review'), ...data }); saveLocal(state); }
    const all = localState().reviews.filter((r) => r.sharerId === review.sharerId);
    const trustScore = Math.round((all.reduce((sum, item) => sum + Number(item.rating), 0) / all.length) * 10) / 10;
    updateLocal('users', review.sharerId, { trustScore });
  },
  subscribeReviews(sharerId, callback) {
    if (firebaseEnabled) return onSnapshot(query(collection(db, 'reviews'), where('sharerId', '==', sharerId)), (snapshot) => callback(snapshot.docs.map(fromSnapshot).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))));
    return listenLocal(() => localState().reviews.filter((review) => review.sharerId === sharerId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(clone), callback);
  },
  subscribeNotifications(userId, callback) {
    if (firebaseEnabled) return onSnapshot(query(collection(db, 'notifications'), where('userId', '==', userId), orderBy('createdAt', 'desc')), (s) => callback(s.docs.map(fromSnapshot)));
    return listenLocal(() => localState().notifications.filter((n) => n.userId === userId).map(clone), callback);
  },
  async createNotification(userId, type, payload) {
    const data = { userId, type, payload, read: false, createdAt: firebaseEnabled ? serverTimestamp() : now() };
    if (firebaseEnabled) throw new Error('Notifications are created by trusted server actions.');
    const state = localState(); state.notifications.unshift({ id: id('notice'), ...data }); saveLocal(state);
  },
  async markNotificationRead(notificationId) { if (firebaseEnabled) return updateDoc(doc(db, 'notifications', notificationId), { read: true }); return updateLocal('notifications', notificationId, { read: true }); },
  resetDemo() { if (!firebaseEnabled) { localStorage.removeItem(STORE_KEY); localStorage.removeItem('tiffi-current-user'); window.dispatchEvent(new Event('tiffi-data')); window.dispatchEvent(new Event('tiffi-auth')); } }
};
