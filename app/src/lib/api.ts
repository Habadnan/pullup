const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

export type Hangout = {
  id: string;
  title: string;
  description: string | null;
  placeName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  spotsLeft: number | null;
  attendeeCount: number;
  distanceMeters: number;
};

export async function fetchNearbyHangouts(latitude: number, longitude: number, radiusMeters = 5000) {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
    radius: String(radiusMeters),
  });
  const res = await fetch(`${API_URL}/hangouts/nearby?${params}`);
  if (!res.ok) {
    throw new Error(`Failed to load hangouts (${res.status})`);
  }
  const body: { hangouts: Hangout[] } = await res.json();
  return body.hangouts;
}
