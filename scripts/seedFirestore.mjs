/*
 * Seeds a Firebase project or the Firestore/Auth emulators with the same demo
 * accounts used by local demo mode. Set GOOGLE_APPLICATION_CREDENTIALS to a
 * service-account JSON file for a real project. For emulators, set
 * FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 and FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099.
 */
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const app = getApps()[0] || initializeApp({ credential: serviceAccount ? cert(JSON.parse(serviceAccount)) : applicationDefault() });
const auth = getAuth(app); const db = getFirestore(app);
const locations = [
  { label: 'Koramangala 5th Block', lat: 12.9352, lng: 77.6245 },
  { label: 'HSR Layout Sector 2', lat: 12.9116, lng: 77.6389 },
  { label: 'Indiranagar 100 Feet Road', lat: 12.9784, lng: 77.6408 }
];
const accounts = [
  // Deliberately marked as demo-only; do not use this status or number for real users.
  { key: 'sharer-asha', name: 'Asha Rao', role: 'sharer', roles: ['sharer', 'seeker'], email: 'asha@tiffi.demo', location: locations[0], preferences: ['South Indian'], trustScore: 4.8, fssai: { status: 'verified', number: 'Demo certificate uploaded', expiry: '2099-12-31', demoOnly: true } },
  { key: 'sharer-karthik', name: 'Karthik Menon', role: 'sharer', email: 'karthik@tiffi.demo', location: locations[1], preferences: ['Kerala'], trustScore: 4.6, fssai: { status: 'verified', number: 'Demo certificate uploaded', expiry: '2099-12-31', demoOnly: true } },
  { key: 'seeker-ria', name: 'Ria Shah', role: 'seeker', email: 'ria@tiffi.demo', location: locations[0], preferences: ['Vegetarian'], trustScore: 0 }
];
const mealSpecs = [
  ['sharer-asha', 'Fresh vegetable pulao', 'Home-cooked pulao with raita. Packed warm for pickup.', ['veg', 'north-indian'], 3, '2026-09-06T19:30:00', 0],
  ['sharer-asha', 'Idli, sambar & chutney', 'Six soft idlis with homemade sambar.', ['veg', 'south-indian'], 2, '2026-09-06T20:00:00', 0],
  ['sharer-karthik', 'Kerala vegetable curry meal', 'Avial, matta rice, beans thoran and papad.', ['veg', 'kerala'], 2, '2026-09-06T20:15:00', 1],
  ['sharer-karthik', 'Jain lemon rice lunch box', 'No onion, no garlic lemon rice with potato fry and curd.', ['veg', 'jain', 'south-indian'], 4, '2026-09-07T12:30:00', 1],
  ['sharer-asha', 'Vegetable biryani', 'Aromatic vegetable dum biryani with onion raita.', ['veg', 'biryani'], 1, '2026-09-06T20:30:00', 0]
];
async function ensureUser(account) { try { return await auth.getUserByEmail(account.email); } catch (error) { if (error.code !== 'auth/user-not-found') throw error; return auth.createUser({ email: account.email, password: 'demo123', displayName: account.name }); } }
const ids = {};
for (const account of accounts) { const user = await ensureUser(account); ids[account.key] = user.uid; const { key, ...profile } = account; await db.collection('users').doc(user.uid).set({ id: user.uid, ...profile, createdAt: Timestamp.now(), updatedAt: Timestamp.now() }, { merge: true }); }
// Seed a free meal too, so the anti-food-waste flow is ready to demonstrate.
for (let index = 0; index < mealSpecs.length; index += 1) { const [owner, title, description, tags, qtyAvailable, pickupTime, locationIndex] = mealSpecs[index]; const mealCategory = pickupTime.includes('12:') ? 'fresh-lunch' : 'fresh-dinner'; const availableUntil = new Date(new Date(pickupTime).getTime() + (mealCategory === 'fresh-lunch' ? 3 : 4) * 60 * 60 * 1000).toISOString(); const isFree = index === 4; await db.collection('listings').doc(`demo-meal-${index + 1}`).set({ id: `demo-meal-${index + 1}`, sharerId: ids[owner], title, description: isFree ? `${description} Shared free so it does not go to waste.` : description, tags, listingMode: isFree ? 'free' : 'exchange', exchangeOptional: isFree, mealCategory, qtyAvailable, pickupTime, availableUntil, imageUrl: '', location: locations[locationIndex], createdAt: Timestamp.now() }, { merge: true }); }
console.log('Seeded 3 users and 5 listings. Demo password: demo123');
