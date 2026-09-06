export const sampleLocations = [
  { label: 'Koramangala 5th Block', lat: 12.9352, lng: 77.6245 },
  { label: 'HSR Layout Sector 2', lat: 12.9116, lng: 77.6389 },
  { label: 'Indiranagar 100 Feet Road', lat: 12.9784, lng: 77.6408 },
  // Centre points used as a manual-location fallback when a user does not share live GPS.
  { label: 'Manyata Embassy Business Park — Nagawara', lat: 13.0484, lng: 77.6207 },
  { label: 'Embassy Golf Links, Domlur', lat: 12.9498, lng: 77.6435 },
  { label: 'Embassy TechVillage, ORR', lat: 12.9305, lng: 77.6910 },
  { label: 'RMZ Ecospace — Bellandur', lat: 12.9199, lng: 77.6798 },
  { label: 'RMZ Ecoworld — Bellandur', lat: 12.9256, lng: 77.6768 },
  { label: 'Bagmane Tech Park — CV Raman Nagar', lat: 12.9786, lng: 77.6611 },
  { label: 'Bagmane World Technology Center — Mahadevapura', lat: 12.9843, lng: 77.6949 },
  { label: 'ITPB / ITPL — Whitefield', lat: 12.9868, lng: 77.7353 },
  { label: 'Electronic City — Phase 1', lat: 12.8549, lng: 77.6633 },
  { label: 'Prestige Tech Park — Marathahalli', lat: 12.9598, lng: 77.7001 },
  { label: 'Global Village Tech Park — Mysore Road', lat: 12.9217, lng: 77.5017 }
];

export function distanceKm(a, b) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return Infinity;
  const radians = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

export function formatDate(value) {
  if (!value) return 'Time to be decided';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.valueOf()) ? 'Time to be decided' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export function prettyStatus(status) { return status ? status.charAt(0).toUpperCase() + status.slice(1) : ''; }
