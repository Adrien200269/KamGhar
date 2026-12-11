/**
 * Geospatial helper utilities for KamGhar
 */

/**
 * Calculates straight-line distance in kilometers using the Haversine formula
 * Useful for fast client-side sorting or fallback calculations.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return Number((R * c).toFixed(2));
}

/**
 * Formats a distance in kilometers or meters for UI display
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m away`;
  }
  return `${distanceKm.toFixed(1)} km away`;
}

/**
 * Kathmandu Valley default center coordinates (useful as fallback for initial launch)
 */
export const DEFAULT_MAP_CENTER = {
  lat: 27.7172,
  lng: 85.324,
  name: "Kathmandu, Nepal",
};

/**
 * Builds a Google Maps turn-by-turn directions URL for navigating to a job/work site.
 * When `origin` is omitted, Google Maps uses the user's current live GPS location.
 */
export function getGoogleMapsDirectionsUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  origin?: { lat: number; lng: number } | null;
}): string {
  const hasDestCoords =
    typeof params.latitude === "number" &&
    typeof params.longitude === "number" &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude) &&
    (params.latitude !== 0 || params.longitude !== 0);

  const rawAddress = params.address?.trim();
  const destination = hasDestCoords
    ? `${params.latitude},${params.longitude}`
    : rawAddress
    ? /nepal/i.test(rawAddress)
      ? rawAddress
      : `${rawAddress}, Nepal`
    : "Kathmandu, Nepal";

  const query = new URLSearchParams({
    api: "1",
    destination,
  });

  if (
    params.origin &&
    Number.isFinite(params.origin.lat) &&
    Number.isFinite(params.origin.lng) &&
    (params.origin.lat !== 0 || params.origin.lng !== 0)
  ) {
    query.set("origin", `${params.origin.lat},${params.origin.lng}`);
  }

  return `https://www.google.com/maps/dir/?${query.toString()}`;
}
