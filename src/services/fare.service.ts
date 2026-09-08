import { FARE_CONFIG } from "../constants/fare";

const EARTH_RADIUS_KM = 6371;
const ASSUMED_AVERAGE_SPEED_KMPH = 30;

interface Coordinates {
  latitude: number;
  longitude: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

// Haversine formula for great-circle distance between two lat/lng points.
export function calculateDistanceKm(pickup: Coordinates, destination: Coordinates): number {
  const dLat = toRadians(destination.latitude - pickup.latitude);
  const dLon = toRadians(destination.longitude - pickup.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(pickup.latitude)) *
      Math.cos(toRadians(destination.latitude)) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function calculateDurationMinutes(distanceKm: number): number {
  return (distanceKm / ASSUMED_AVERAGE_SPEED_KMPH) * 60;
}

export function calculateFare(distanceKm: number, durationMinutes: number): number {
  const fare =
    FARE_CONFIG.BASE_FARE +
    distanceKm * FARE_CONFIG.DISTANCE_RATE_PER_KM +
    durationMinutes * FARE_CONFIG.TIME_RATE_PER_MINUTE;

  return Math.round(fare);
}

export function estimateRide(pickup: Coordinates, destination: Coordinates) {
  const distance = calculateDistanceKm(pickup, destination);
  const duration = calculateDurationMinutes(distance);
  const estimatedFare = calculateFare(distance, duration);

  return {
    distance: Math.round(distance * 100) / 100,
    duration: Math.round(duration * 100) / 100,
    estimatedFare,
  };
}
