export interface Coords { lat: number; lng: number; gps: boolean }
// Centre of Koramangala, Bengaluru - used when location permission is denied
export const DEFAULT_COORDS = { lat: 12.9352, lng: 77.6245 };

export function getPosition(): Promise<Coords> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ ...DEFAULT_COORDS, gps: false });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, gps: true }),
      () => resolve({ ...DEFAULT_COORDS, gps: false }),
      { timeout: 8000, maximumAge: 60000 }
    );
  });
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
