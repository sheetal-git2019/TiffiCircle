# TiffiCircle MVP

**Case study:** [TiffiCircle product case study (PDF)](https://github.com/sheetal-git2019/TiffiCircle/blob/main/docs/TiffiCircle_Case_Study.pdf)

TiffiCircle is a lightweight, location-aware web app for neighbours to share extra **vegetarian and Jain home-cooked meals**. It is a React + Firebase MVP with a local, seeded demo mode so the core product flow is runnable immediately.

## What works

- Email sign-up/sign-in with Firebase Auth (or zero-config demo sign-in).
- Dual-role profile (a user can be a seeker, sharer, or both), neighbourhood, cuisine preferences, and trust score.
- Veg Home Food and Jain Home Food meal posts with portions, pickup time, location, and optional Firebase Storage photo.
- Fresh-meal expiry windows: Lunch remains bookable for 3 hours after pickup begins, Dinner for 4 hours, and Dry Snacks for 24 hours.
- Three Food Share Options: **Home Food Sale** (a FSSAI-verified sharer sets a per-portion price; payment is arranged at pickup), **Food Exchange** (a money-free vegetarian home-food exchange), and **Zero-Waste Share**. Zero-Waste Share means free food to prevent waste; it can optionally welcome an exchange offer, but it remains free either way.
- Sharer FSSAI submission flow with private certificate upload, pending/expired states, and a consumer-facing verified badge after manual admin review.
- Nearby Veg & Jain Home Food feed with browser live geolocation, a sample-neighbourhood fallback, 2 km/5 km radius, and food-type filters.
- Booking flow: `Requested → Confirmed → Collected`.
- Live in-app booking notifications using Firestore listeners.
- Collected-meal reviews that update the sharer's trust score.
- A Firebase Admin seed command plus basic unit tests for shared helpers.

## Quick start: local demo mode

```bash
npm install
npm run dev
```

Open the printed localhost URL. Without Firebase environment variables, the app starts in **local demo mode** and saves its data in browser local storage.

Demo accounts (any password is accepted in local mode):

| Role | Email |
| --- | --- |
| Sharer + Seeker | `asha@tiffi.demo` |
| Sharer | `karthik@tiffi.demo` |
| Seeker | `ria@tiffi.demo` |

Use **Reset all local demo data** on the Profile page to restore the five starter meals. This is deliberately a development-only convenience; it does not show when Firebase is connected.

The two seeded sharer accounts are marked **demo FSSAI-verified** so you can demonstrate the Home Food Sale price flow. This is sample data only; real users still need manual FSSAI verification.

## Connect Firebase

1. Create a Firebase project and enable **Authentication → Email/Password**, Firestore Database, and Storage.
2. Copy `.env.example` to `.env.local` and add your Web app Firebase configuration values.
3. Install the server dependencies, then install the Firebase CLI, authenticate, and deploy the rules, index, Storage rules, and protected server actions:

```bash
cd functions
npm install
cd ..
npm install -g firebase-tools
firebase login
firebase use YOUR_PROJECT_ID
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

4. Start the app with `npm run dev`.

To use the Emulator Suite, set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local`, then run:

```bash
firebase emulators:start
```

The client automatically points Auth, Firestore, Storage, and Functions to `127.0.0.1` ports declared in `firebase.json`.

### Protected marketplace actions

In Firebase mode, bookings, confirmation/rejection, collection, reviews, notifications, trust-score calculation, and meal deletion run through Firebase Callable Functions. The client cannot manufacture a booking for a different listing, write a notification, increment a trust score, submit more than one review, or confirm the final portion twice. `functions/index.js` uses Firestore transactions to make the confirm-and-decrement step atomic.

This protection is active only after the Functions deployment above. The published Vercel demo remains intentionally local-demo mode until Firebase environment variables and Functions are configured in Vercel.

## Live location for apartment and IT-park communities

On the feed, choose **Use live location** and allow the browser permission. The app calculates distance from that device location and shows meals within 2 km or 5 km. When a sharer posts a meal, **Use my live location for this meal** saves that device's latitude and longitude with the listing, so colleagues in the same IT park or nearby offices can find it.

As a privacy-friendly fallback, the location pickers include common Bengaluru IT hubs: Manyata Embassy Business Park, Embassy Golf Links (Domlur), Embassy TechVillage (ORR), RMZ Ecospace, RMZ Ecoworld, Bagmane Tech Park, Bagmane World Technology Center, ITPB/ITPL, Electronic City Phase 1, Prestige Tech Park, and Global Village Tech Park.

Browser location works on `localhost` during development and requires HTTPS after deployment. Firebase Hosting provides HTTPS automatically. If location permission is denied, users can select a sample area instead.

## FSSAI verification workflow

Sharers can open **FSSAI** in the navigation to submit their registration/licence number, certificate expiry date, and a private PDF/image certificate. The app records the submission as **Pending review**; it never grants the verified badge automatically. A trusted administrator must review the private certificate and set `users/{uid}.fssai.status` to `verified` using Firebase Admin SDK or the Firebase Console. The public meal page then shows **FSSAI-verified food business** only while the certificate is valid.

## Seed Firebase demo records

The seed script creates three Auth users and five listings. For an emulator terminal:

```bash
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
npm run seed
```

For a real project, authenticate Application Default Credentials with `gcloud auth application-default login`, or provide a JSON service account in `FIREBASE_SERVICE_ACCOUNT_JSON`, then run `npm run seed`. All seeded Firebase accounts use password `demo123`.

## Demo script

1. Sign in as `asha@tiffi.demo` and post a vegetarian meal.
2. Sign out; sign in as `ria@tiffi.demo`. Filter meals, open one, and choose **Request this meal**.
3. Sign out; return as Asha. **Alerts** and **Bookings** show the request. Choose **Confirm pickup**, then **Mark collected**.
4. Return as Ria. In My bookings select **Leave a review**. The sharer's trust score is recalculated from reviews.

## Commands

```bash
npm run dev       # local development server
npm run build     # production bundle
npm run test      # helper unit tests
npm run seed      # Firebase Admin seed script
```

## Project layout

```text
src/App.jsx             # screens, routing, and user flow components
src/services/firebase.js # Firebase initialisation + Emulator support
src/services/api.js      # Firestore/Storage implementation and local demo adapter
src/seed/demoData.js    # browser demo records
scripts/seedFirestore.mjs # Firebase Admin seed command
firestore.rules         # MVP Firestore access rules
storage.rules           # listing image upload rules
```

## Notes for a production iteration

Booking, notifications, review eligibility, trust-score aggregation, and inventory confirmation are server-enforced through Callable Functions and Firestore transactions. Next production steps: Firebase Rules Emulator tests, moderation, food-safety fields (ingredients, allergens, preparation/storage guidance), and a Circle/community model alongside geospatial search.
