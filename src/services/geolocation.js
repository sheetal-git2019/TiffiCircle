// Browser Geolocation works on localhost during development and HTTPS in production.
// Coordinates are stored with a listing so nearby seekers can be matched without Maps.
export function getCurrentLocation(label = 'Current device location') {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('This browser does not support location services.')); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ label, lat: position.coords.latitude, lng: position.coords.longitude }),
      () => reject(new Error('Location permission was not granted.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}
