import { test } from "node:test";
import assert from "node:assert/strict";
import {
  distanceMiles,
  openMapLocations,
  zipLookup,
  zipSchema,
} from "../src/locations.js";

const feature = (id: number, lon: number, country = "US") => ({
  geometry: { type: "Point", coordinates: [lon, 40] },
  properties: {
    osm_type: "N",
    osm_id: id,
    name: "Coffee branch",
    countrycode: country,
    street: "Main Street",
    housenumber: String(id),
    city: "Test City",
    state: "New York",
    postcode: "10001",
  },
});
test("US ZIP validation preserves leading zeros and rejects non-US formats", () => {
  assert.equal(zipSchema.parse("02108"), "02108");
  for (const code of ["2108", "10001-1234", "SW1A 1AA", "../10001"])
    assert.equal(zipSchema.safeParse(code).success, false);
});
test("ZIP lookup returns a labeled approximate center and caches repeated requests", async () => {
  let calls = 0;
  const lookup = zipLookup(async (input) => {
    assert.equal(String(input), "https://api.zippopotam.us/us/02108");
    calls++;
    return Response.json({
      places: [
        {
          latitude: "42.3576",
          longitude: "-71.0655",
          "place name": "Boston",
          "state abbreviation": "MA",
        },
      ],
    });
  });
  assert.deepEqual(await lookup("02108"), {
    zip: "02108",
    label: "Boston, MA 02108",
    latitude: 42.3576,
    longitude: -71.0655,
  });
  await lookup("02108");
  assert.equal(calls, 1);
});
test("unknown ZIPs and provider outages are errors, not made-up coordinates", async () => {
  await assert.rejects(
    zipLookup(async () => new Response(null, { status: 404 }))("00000"),
    /couldn't find/,
  );
  await assert.rejects(
    zipLookup(async () => {
      throw new Error("offline");
    })("10001"),
    /unavailable/,
  );
});
test("business search keeps separate branches, filters US/radius, and orders by distance", async () => {
  const service = openMapLocations(async (input) => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get("q"), "Coffee");
    assert.equal(url.searchParams.get("countrycode"), "US");
    assert.equal(url.searchParams.get("dedupe"), "0");
    assert.ok(url.searchParams.get("bbox"));
    return Response.json({
      features: [
        feature(2, -73.99),
        feature(1, -74),
        feature(3, -70),
        feature(4, -74, "CA"),
        feature(1, -74),
        {},
      ],
    });
  });
  const result = await service.search({
    q: "Coffee",
    lat: 40,
    lng: -74,
    miles: 1,
  });
  assert.deepEqual(
    result.places.map((p) => p.id),
    ["node/1", "node/2"],
  );
  assert.equal(result.places[0].distanceMiles, 0);
  assert.equal(
    result.places[0].address,
    "1 Main Street, Test City, New York, 10001",
  );
  assert.match(result.attribution, /OpenStreetMap/);
});
test("search caches identical requests and coalesces concurrent requests", async () => {
  let calls = 0;
  const service = openMapLocations(async () => {
    calls++;
    return Response.json({ features: [] });
  });
  const query = { q: "Coffee", lat: 40, lng: -74, miles: 5 };
  await Promise.all([service.search(query), service.search(query)]);
  await service.search(query);
  assert.equal(calls, 1);
});
test("search failure is distinct from no matches and invalid radii do not reach provider", async () => {
  const service = openMapLocations(
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(
    service.search({ q: "Coffee", lat: 40, lng: -74, miles: 5 }),
    /unavailable/,
  );
  await assert.rejects(
    service.search({ q: "Coffee", lat: 40, lng: -74, miles: 500 }),
    /Choose/,
  );
});
test("distance calculation works across the date line", () => {
  const distance = distanceMiles(
    { latitude: 0, longitude: 179.99 },
    { latitude: 0, longitude: -179.99 },
  );
  assert.ok(distance > 1.3 && distance < 1.5);
});
