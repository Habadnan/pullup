import { auth } from "./firebase";
export type Profile = { id: string; displayName: string; bio: string };
export type Hangout = {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  description: string;
  placeName: string;
  meetingAddress: string;
  placeId: string | null;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  maxSpots: number | null;
  distanceMiles?: number;
  attendeeCount: number;
  joined: boolean;
  removed: boolean;
  cancelledAt: string | null;
};
export type Detail = Hangout & {
  attendees: Pick<Profile, "id" | "displayName">[];
};
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const user = auth().currentUser;
  if (!user) throw new Error("Please sign in.");
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error ?? "Unable to complete request.");
    return result as T;
  } finally {
    clearTimeout(timeout);
  }
}
