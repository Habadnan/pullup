import { z } from "zod";

export const zipSchema = z
  .string()
  .trim()
  .regex(/^\d{5}$/, "Enter a 5-digit US ZIP code");
export const centerSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  miles: z.coerce
    .number()
    .refine(
      (value) => [1, 5, 10, 25].includes(value),
      "Choose 1, 5, 10, or 25 miles",
    )
    .default(5),
});
export const placeQuerySchema = centerSchema.extend({
  q: z.string().trim().min(2).max(100),
});
export type Area = {
  latitude: number;
  longitude: number;
  label: string;
  zip?: string;
};
export type Place = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  url: string;
};
export type LocationService = {
  zip(code: string): Promise<Area>;
  search(
    query: z.infer<typeof placeQuerySchema>,
  ): Promise<{ places: Place[]; attribution: string; attributionUrl: string }>;
};
export class LocationError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
export const METERS_PER_MILE = 1609.344;
export function distanceMiles(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const lat = radians(b.latitude - a.latitude);
  const lon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(lon / 2) ** 2;
  return (
    (6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, h)))) / METERS_PER_MILE
  );
}
export function zipLookup(fetcher: typeof fetch = fetch) {
  const cache = new Map<string, { value: Area; expires: number }>();
  return async (input: string): Promise<Area> => {
    const code = zipSchema.parse(input);
    const cached = cache.get(code);
    if (cached && cached.expires > Date.now()) return cached.value;
    let response: Response;
    try {
      response = await fetcher(`https://api.zippopotam.us/us/${code}`, {
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new LocationError(
        503,
        "ZIP lookup is unavailable. Try again or use your current location.",
      );
    }
    if (response.status === 404)
      throw new LocationError(
        404,
        "We couldn't find that US ZIP code. Check the five digits.",
      );
    if (!response.ok)
      throw new LocationError(
        503,
        "ZIP lookup is unavailable. Please try again.",
      );
    const data = z
      .object({
        places: z
          .array(
            z.object({
              latitude: z.coerce.number().min(-90).max(90),
              longitude: z.coerce.number().min(-180).max(180),
              "place name": z.string(),
              "state abbreviation": z.string(),
            }),
          )
          .min(1),
      })
      .safeParse(await response.json());
    if (!data.success)
      throw new LocationError(
        503,
        "ZIP lookup returned an incomplete result. Try another ZIP code.",
      );
    const place = data.data.places[0];
    const area = {
      latitude: place.latitude,
      longitude: place.longitude,
      label: `${place["place name"]}, ${place["state abbreviation"]} ${code}`,
      zip: code,
    };
    if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
    cache.set(code, { value: area, expires: Date.now() + 86400000 });
    return area;
  };
}

const featureSchema = z.object({
  geometry: z.object({
    type: z.literal("Point"),
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  }),
  properties: z.object({
    osm_type: z.enum(["N", "W", "R"]),
    osm_id: z.number().int(),
    name: z.string().min(1),
    countrycode: z.string(),
    street: z.string().optional(),
    housenumber: z.string().optional(),
    city: z.string().optional(),
    locality: z.string().optional(),
    state: z.string().optional(),
    postcode: z.string().optional(),
  }),
});
export function openMapLocations(
  fetcher: typeof fetch = fetch,
): LocationService {
  const zip = zipLookup(fetcher);
  type Results = Awaited<ReturnType<LocationService["search"]>>;
  const cache = new Map<string, { result: Results; expires: number }>();
  const pending = new Map<string, Promise<Results>>();
  async function search(
    input: z.infer<typeof placeQuerySchema>,
  ): Promise<Results> {
    const query = placeQuerySchema.parse(input);
    const key = JSON.stringify(query);
    const cached = cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.result;
    if (pending.has(key)) return pending.get(key)!;
    const lookup = (async () => {
      const url = new URL(
        process.env.PHOTON_URL ?? "https://photon.komoot.io/api/",
      );
      url.search = new URLSearchParams({
        q: query.q,
        lat: String(query.lat),
        lon: String(query.lng),
        limit: "50",
        lang: "en",
        countrycode: "US",
        dedupe: "0",
        location_bias_scale: "0",
      }).toString();
      // Request the enclosing rectangle, then enforce the actual circular distance below.
      const latDelta = query.miles / 68.7;
      const lonDelta =
        latDelta / Math.max(0.01, Math.cos((query.lat * Math.PI) / 180));
      if (query.lng - lonDelta >= -180 && query.lng + lonDelta <= 180) {
        url.searchParams.set(
          "bbox",
          `${query.lng - lonDelta},${Math.max(-90, query.lat - latDelta)},${query.lng + lonDelta},${Math.min(90, query.lat + latDelta)}`,
        );
      }
      let response: Response;
      try {
        response = await fetcher(url, {
          signal: AbortSignal.timeout(12000),
          headers: {
            "User-Agent": "PullUp/1.0 (https://github.com/Habadnan/pullup)",
          },
        });
      } catch {
        throw new LocationError(
          503,
          "Place search is taking too long. Please try again.",
        );
      }
      if (!response.ok)
        throw new LocationError(
          503,
          "Place search is temporarily unavailable. Please try again shortly.",
        );
      const data = z
        .object({ features: z.array(z.unknown()) })
        .safeParse(await response.json());
      if (!data.success)
        throw new LocationError(
          503,
          "Place search returned an incomplete response. Please try again.",
        );
      const unique = new Map<string, Place>();
      for (const raw of data.data.features) {
        const feature = featureSchema.safeParse(raw);
        if (!feature.success) continue;
        const { properties: p, geometry } = feature.data;
        if (p.countrycode.toUpperCase() !== "US") continue;
        const [longitude, latitude] = geometry.coordinates;
        const distance = distanceMiles(
          { latitude: query.lat, longitude: query.lng },
          { latitude, longitude },
        );
        if (distance > query.miles) continue;
        const type = { N: "node", W: "way", R: "relation" }[p.osm_type];
        const id = `${type}/${p.osm_id}`;
        const street = [p.housenumber, p.street].filter(Boolean).join(" ");
        const address = [street, p.city ?? p.locality, p.state, p.postcode]
          .filter(Boolean)
          .join(", ");
        unique.set(id, {
          id,
          name: p.name,
          address:
            address ||
            "Street address not listed — check the map before choosing.",
          latitude,
          longitude,
          distanceMiles: distance,
          url: `https://www.openstreetmap.org/${id}`,
        });
      }
      const result = {
        places: [...unique.values()].sort(
          (a, b) => a.distanceMiles - b.distanceMiles,
        ),
        attribution: "© OpenStreetMap contributors · Search by Photon",
        attributionUrl: "https://www.openstreetmap.org/copyright",
      };
      if (cache.size >= 128) cache.delete(cache.keys().next().value!);
      cache.set(key, { result, expires: Date.now() + 300000 });
      return result;
    })();
    pending.set(key, lookup);
    try {
      return await lookup;
    } finally {
      pending.delete(key);
    }
  }
  return { zip, search };
}
