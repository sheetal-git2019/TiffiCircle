import { sampleLocations } from '../utils/helpers';

export const demoUsers = [
  // Demo-only status: lets presentations exercise paid listings without implying a real certificate.
  { id: 'sharer-asha', name: 'Asha Rao', role: 'sharer', roles: ['sharer', 'seeker'], email: 'asha@tiffi.demo', location: sampleLocations[0], preferences: ['South Indian'], trustScore: 4.8, fssai: { status: 'verified', number: 'Demo certificate uploaded', expiry: '2099-12-31', demoOnly: true } },
  { id: 'sharer-karthik', name: 'Karthik Menon', role: 'sharer', email: 'karthik@tiffi.demo', location: sampleLocations[1], preferences: ['Kerala'], trustScore: 4.6, fssai: { status: 'verified', number: 'Demo certificate uploaded', expiry: '2099-12-31', demoOnly: true } },
  { id: 'seeker-ria', name: 'Ria Shah', role: 'seeker', email: 'ria@tiffi.demo', location: sampleLocations[0], preferences: ['Vegetarian'], trustScore: 0 }
];

// Starter meals use Food Exchange, so the local demo never implies that a real FSSAI
// verification was performed. A verified sharer can create a priced Sale in the app.
export const demoListings = [
  { id: 'meal-1', sharerId: 'sharer-asha', title: 'Fresh vegetable pulao', description: 'Home-cooked pulao with raita. Packed warm for pickup.', tags: ['veg', 'north-indian'], listingMode: 'exchange', mealCategory: 'fresh-dinner', qtyAvailable: 3, pickupTime: '2026-09-06T19:30:00', availableUntil: '2026-09-06T23:30:00', location: sampleLocations[0] },
  { id: 'meal-2', sharerId: 'sharer-asha', title: 'Idli, sambar & chutney', description: 'Six soft idlis with homemade sambar.', tags: ['veg', 'south-indian'], listingMode: 'exchange', mealCategory: 'fresh-dinner', qtyAvailable: 2, pickupTime: '2026-09-06T20:00:00', availableUntil: '2026-09-07T00:00:00', location: sampleLocations[0] },
  { id: 'meal-3', sharerId: 'sharer-karthik', title: 'Kerala vegetable curry meal', description: 'Avial, matta rice, beans thoran and papad.', tags: ['veg', 'kerala'], listingMode: 'exchange', mealCategory: 'fresh-dinner', qtyAvailable: 2, pickupTime: '2026-09-06T20:15:00', availableUntil: '2026-09-07T00:15:00', location: sampleLocations[1] },
  { id: 'meal-4', sharerId: 'sharer-karthik', title: 'Jain lemon rice lunch box', description: 'No onion, no garlic lemon rice with potato fry and curd.', tags: ['veg', 'jain', 'south-indian'], listingMode: 'exchange', mealCategory: 'fresh-lunch', qtyAvailable: 4, pickupTime: '2026-09-07T12:30:00', availableUntil: '2026-09-07T15:30:00', location: sampleLocations[1] },
  { id: 'meal-5', sharerId: 'sharer-asha', title: 'Vegetable biryani', description: 'Aromatic vegetable dum biryani with onion raita. Shared free so it does not go to waste.', tags: ['veg', 'biryani'], listingMode: 'free', exchangeOptional: true, mealCategory: 'fresh-dinner', qtyAvailable: 1, pickupTime: '2026-09-06T20:30:00', availableUntil: '2026-09-07T00:30:00', location: sampleLocations[0] }
];
