import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { buildApp } from "../src/app.js";
import type { IdentityService } from "../src/auth.js";

// Test identities exist only in this test process and isolated database; never in the app.
const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString || !new URL(connectionString).pathname.endsWith("_test"))
  throw new Error(
    "TEST_DATABASE_URL must name an isolated database ending in _test",
  );
const db = new pg.Pool({ connectionString });
const removed = new Set<string>();
const auth: IdentityService = {
  async verify(token) {
    if (token === "invalid" || removed.has(token))
      throw new Error("Invalid token");
    return {
      uid: token.replace(":old", ""),
      verified: token !== "unverified",
      authTime: token.endsWith(":old") ? 0 : Date.now() / 1000,
    };
  },
  async deleteUser(id) {
    removed.add(id);
  },
};
process.env.CORS_ORIGINS = "http://localhost:8081";
const app = await buildApp(db, auth, { logger: false, rateLimit: false });
const request = (
  user: string,
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  payload?: object,
) =>
  app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${user}` },
    payload,
  });
const create = async (host: string, maxSpots: number | null = 1) => {
  const result = await request(host, "POST", "/hangouts", {
    title: "Integration test hangout",
    placeName: "Test location",
    latitude: 40,
    longitude: -74,
    startsAt: new Date(Date.now() + 3600000).toISOString(),
    endsAt: new Date(Date.now() + 7200000).toISOString(),
    maxSpots,
  });
  assert.equal(result.statusCode, 201, result.body);
  return result.json().id as string;
};
before(async () => {
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  for (const name of ["001_init.sql", "003_v1.sql", "004_meeting_place.sql"])
    await db.query(
      await readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8"),
    );
  for (const user of ["host", "guest", "other", "admin", "delete-me"])
    assert.equal(
      (await request(user, "PUT", "/me", { displayName: user })).statusCode,
      200,
    );
});
after(async () => {
  await app.close();
  await db.end();
});
test("requires verified auth and rejects old development bypass", async () => {
  assert.equal(
    (
      await app.inject({
        method: "GET",
        url: "/hangouts/nearby?lat=40&lng=-74",
        headers: { "x-dev-user": "host" },
      })
    ).statusCode,
    401,
  );
  assert.equal((await request("invalid", "GET", "/me")).statusCode, 401);
  assert.equal((await request("unverified", "GET", "/me")).statusCode, 403);
});
test("new users have no profile until they create one; no seeded activity", async () => {
  assert.equal((await request("new-user", "GET", "/me")).json().profile, null);
  assert.deepEqual(
    (await request("guest", "GET", "/hangouts/nearby?lat=40&lng=-74")).json()
      .hangouts,
    [],
  );
});
test("concurrent join admits only one guest and duplicate joins are idempotent even when full", async () => {
  const id = await create("host");
  const results = await Promise.all(
    ["guest", "other"].map((user) =>
      request(user, "POST", `/hangouts/${id}/join`),
    ),
  );
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
  const winner = results[0].statusCode === 200 ? "guest" : "other";
  assert.equal(
    (await request(winner, "POST", `/hangouts/${id}/join`)).statusCode,
    200,
  );
  assert.equal(
    (await request("host", "GET", `/hangouts/${id}`)).json().attendeeCount,
    1,
  );
  assert.equal(
    (await request(winner, "DELETE", `/hangouts/${id}/join`)).statusCode,
    200,
  );
  assert.equal(
    (await request("other", "POST", `/hangouts/${id}/join`)).statusCode,
    200,
  );
});
test("only hosts can cancel and remove; removed guests cannot rejoin", async () => {
  const id = await create("host");
  assert.equal(
    (await request("guest", "POST", `/hangouts/${id}/join`)).statusCode,
    200,
  );
  assert.equal(
    (await request("other", "POST", `/hangouts/${id}/cancel`)).statusCode,
    404,
  );
  assert.equal(
    (await request("other", "DELETE", `/hangouts/${id}/attendees/guest`))
      .statusCode,
    404,
  );
  assert.equal(
    (await request("host", "DELETE", `/hangouts/${id}/attendees/guest`))
      .statusCode,
    200,
  );
  assert.equal(
    (await request("guest", "POST", `/hangouts/${id}/join`)).statusCode,
    403,
  );
  assert.equal(
    (await request("host", "POST", `/hangouts/${id}/cancel`)).statusCode,
    200,
  );
  assert.equal(
    (await request("other", "POST", `/hangouts/${id}/join`)).statusCode,
    404,
  );
  assert.ok(
    !(await request("other", "GET", "/hangouts/nearby?lat=40&lng=-74"))
      .json()
      .hangouts.some((h: { id: string }) => h.id === id),
  );
});
test("blocks hide content in both directions and remove shared attendance", async () => {
  const id = await create("host", null);
  await request("guest", "POST", `/hangouts/${id}/join`);
  assert.equal(
    (await request("guest", "POST", "/blocks/host")).statusCode,
    200,
  );
  assert.equal(
    (await request("guest", "GET", `/hangouts/${id}`)).statusCode,
    404,
  );
  assert.equal((await request("host", "GET", "/users/guest")).statusCode, 404);
  assert.equal(
    (await request("guest", "POST", `/hangouts/${id}/join`)).statusCode,
    404,
  );
  assert.equal(
    (await request("host", "GET", `/hangouts/${id}`)).json().attendeeCount,
    0,
  );
  await request("guest", "DELETE", "/blocks/host");
  assert.equal(
    (await request("guest", "GET", `/hangouts/${id}`)).statusCode,
    200,
  );
});
test("invalid identifiers, locations, times, and empty reports produce validation errors", async () => {
  assert.equal(
    (await request("host", "GET", "/hangouts/not-a-uuid")).statusCode,
    400,
  );
  assert.equal(
    (await request("host", "GET", "/hangouts/nearby?lat=100&lng=-74"))
      .statusCode,
    400,
  );
  assert.equal(
    (await request("host", "POST", "/reports", { userId: "guest", reason: "" }))
      .statusCode,
    400,
  );
  assert.equal(
    (
      await request("host", "POST", "/hangouts", {
        title: "Bad date",
        placeName: "Test",
        latitude: 40,
        longitude: -74,
        startsAt: "2020-01-01T00:00:00Z",
        endsAt: "2020-01-02T00:00:00Z",
      })
    ).statusCode,
    400,
  );
});
test("expired events cannot be joined or discovered", async () => {
  const id = await create("host");
  await db.query(
    "UPDATE hangouts SET starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' WHERE id=$1",
    [id],
  );
  assert.equal(
    (await request("guest", "POST", `/hangouts/${id}/join`)).statusCode,
    404,
  );
  assert.ok(
    !(await request("guest", "GET", "/hangouts/nearby?lat=40&lng=-74"))
      .json()
      .hangouts.some((h: { id: string }) => h.id === id),
  );
});
test("reports require admin access and hiding content removes it from discovery", async () => {
  process.env.ADMIN_UIDS = "admin";
  const id = await create("host");
  assert.equal(
    (
      await request("guest", "POST", "/reports", {
        hangoutId: id,
        reason: "Review this hangout",
      })
    ).statusCode,
    201,
  );
  assert.equal(
    (await request("guest", "GET", "/admin/reports")).statusCode,
    403,
  );
  const report = (await request("admin", "GET", "/admin/reports")).json()
    .reports[0];
  assert.equal(
    (
      await request("admin", "POST", `/admin/reports/${report.id}/resolve`, {
        action: "hide-hangout",
        note: "Reviewed in test",
      })
    ).statusCode,
    200,
  );
  assert.equal(
    (await request("guest", "GET", `/hangouts/${id}`)).statusCode,
    404,
  );
});
test("deletion needs recent sign-in and removes account and dependent content", async () => {
  const id = await create("delete-me");
  await request("guest", "POST", `/hangouts/${id}/join`);
  assert.equal(
    (await request("delete-me:old", "DELETE", "/me")).statusCode,
    401,
  );
  assert.equal((await request("delete-me", "DELETE", "/me")).statusCode, 200);
  assert.ok(removed.has("delete-me"));
  assert.equal(
    (await db.query("SELECT 1 FROM users WHERE id=$1", ["delete-me"])).rowCount,
    0,
  );
  assert.equal(
    (await db.query("SELECT 1 FROM hangouts WHERE id=$1", [id])).rowCount,
    0,
  );
  assert.equal((await request("delete-me", "GET", "/me")).statusCode, 401);
});

test("browser preflight permits profile saves and account/attendance deletion", async () => {
  for (const method of ["PUT", "DELETE"]) {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/me",
      headers: {
        origin: "http://localhost:8081",
        "access-control-request-method": method,
        "access-control-request-headers": "authorization,content-type",
      },
    });
    assert.equal(response.statusCode, 204);
    assert.equal(
      response.headers["access-control-allow-origin"],
      "http://localhost:8081",
    );
    assert.ok(
      String(response.headers["access-control-allow-methods"])
        .split(",")
        .map((value) => value.trim())
        .includes(method),
    );
  }
  const denied = await app.inject({
    method: "OPTIONS",
    url: "/me",
    headers: {
      origin: "https://untrusted.example",
      "access-control-request-method": "PUT",
    },
  });
  assert.equal(denied.headers["access-control-allow-origin"], undefined);
});

test("selected branch address persists and discovery respects radius in miles", async () => {
  const created = await request("host", "POST", "/hangouts", {
    title: "Branch selection test",
    placeName: "Coffee branch",
    meetingAddress: "123 Main St",
    placeId: "node/123",
    latitude: 40.05,
    longitude: -74,
    startsAt: new Date(Date.now() + 3600000).toISOString(),
    endsAt: new Date(Date.now() + 7200000).toISOString(),
  });
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().id;
  const narrow = (
    await request("guest", "GET", "/hangouts/nearby?lat=40&lng=-74&radius=1609")
  ).json().hangouts;
  assert.ok(!narrow.some((h: { id: string }) => h.id === id));
  const wide = (
    await request("guest", "GET", "/hangouts/nearby?lat=40&lng=-74&radius=8047")
  ).json().hangouts;
  const h = wide.find((h: { id: string }) => h.id === id);
  assert.equal(h.meetingAddress, "123 Main St");
  assert.equal(h.placeId, "node/123");
  assert.ok(h.distanceMiles > 3 && h.distanceMiles < 4);
});
test("lookup routes reject unauthenticated callers and invalid ZIP/search inputs", async () => {
  assert.equal(
    (await app.inject({ method: "GET", url: "/locations/zip/10001" }))
      .statusCode,
    401,
  );
  assert.equal(
    (await request("guest", "GET", "/locations/zip/1234")).statusCode,
    400,
  );
  assert.equal(
    (
      await request(
        "guest",
        "GET",
        "/locations/places?q=x&lat=40&lng=-74&miles=100",
      )
    ).statusCode,
    400,
  );
});

test("hangout validation names the missing title and expired start time", async () => {
  const result = await request("host", "POST", "/hangouts", {
    title: "   ",
    placeName: "Public meeting place",
    latitude: 40,
    longitude: -74,
    startsAt: "2020-01-01T12:00:00Z",
    endsAt: "2020-01-01T13:00:00Z",
  });
  assert.equal(result.statusCode, 400);
  assert.match(result.json().error, /Enter a title for your hangout/);
  assert.match(result.json().error, /start date and time in the future/);
  assert.doesNotMatch(result.json().error, /Too small/);
});
