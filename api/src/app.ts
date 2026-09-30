import {
  openMapLocations,
  zipSchema,
  placeQuerySchema,
  type LocationService,
} from "./locations.js";
import Fastify, { type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { Identity, IdentityService } from "./auth.js";

declare module "fastify" {
  interface FastifyRequest {
    identity: Identity | null;
  }
}
class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
const uid = (req: FastifyRequest) => req.identity!.uid;
const idParam = z.object({ id: z.uuid() });
const personParam = z.object({ id: z.string().min(1).max(128) });
const profile = z.object({
  displayName: z.string().trim().min(1).max(60),
  bio: z.string().trim().max(240).default(""),
});
const hangoutInput = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a title for your hangout.")
      .max(80, "Keep the title under 81 characters."),
    description: z.string().trim().max(500).default(""),
    placeName: z.string().trim().min(1, "Choose a meeting place.").max(120),
    meetingAddress: z.string().trim().max(500).default(""),
    placeId: z
      .string()
      .regex(/^(node|way|relation)\/\d+$/)
      .optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    maxSpots: z.number().int().min(1).max(1000).nullable().default(null),
  })
  .refine(
    (b) => new Date(b.endsAt) > new Date(b.startsAt),
    "Choose an end time after the start time.",
  )
  .refine(
    (b) => new Date(b.startsAt).getTime() > Date.now(),
    "Choose a start date and time in the future. Your selected time has already passed.",
  );
const selectHangout = (
  extra = "",
) => `SELECT ${extra}h.id, h.host_id AS "hostId", u.display_name AS "hostName", h.title, h.description,
 h.meeting_address AS "meetingAddress", h.place_id AS "placeId", h.place_name AS "placeName", ST_Y(h.location::geometry) AS latitude, ST_X(h.location::geometry) AS longitude,
 h.starts_at AS "startsAt", h.ends_at AS "endsAt", h.max_spots AS "maxSpots", h.cancelled_at AS "cancelledAt",
 (SELECT count(*)::int FROM attendees a WHERE a.hangout_id=h.id) AS "attendeeCount",
 EXISTS(SELECT 1 FROM attendees a WHERE a.hangout_id=h.id AND a.user_id=$1) AS joined,
 EXISTS(SELECT 1 FROM hangout_removals r WHERE r.hangout_id=h.id AND r.user_id=$1) AS removed
 FROM hangouts h JOIN users u ON u.id=h.host_id`;
const visible = `h.moderated_at IS NULL AND NOT u.deleting AND NOT EXISTS
 (SELECT 1 FROM blocks b WHERE (b.blocker_id=$1 AND b.blocked_id=h.host_id) OR (b.blocker_id=h.host_id AND b.blocked_id=$1))`;

export async function buildApp(
  db: Pool,
  auth: IdentityService,
  options: {
    logger?: boolean;
    rateLimit?: boolean;
    locations?: LocationService;
  } = {},
) {
  const app = Fastify({ logger: options.logger ?? true, bodyLimit: 16_384 });
  app.decorateRequest("identity", null);
  await app.register(cors, {
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    origin: (process.env.CORS_ORIGINS ?? "").split(",").filter(Boolean),
  });
  await app.register(rateLimit, {
    max: options.rateLimit === false ? 100000 : 120,
    timeWindow: "1 minute",
  });
  app.setErrorHandler((error, req, reply) => {
    if (error instanceof z.ZodError)
      return reply
        .code(400)
        .send({ error: error.issues.map((i) => i.message).join("; ") });
    const e = error as Error & { statusCode?: number; code?: string };
    if (e.code === "23503")
      return reply
        .code(404)
        .send({ error: "Referenced item no longer exists" });
    if (e.statusCode && e.statusCode < 500)
      return reply.code(e.statusCode).send({ error: e.message });
    req.log.error(error);
    return reply
      .code(500)
      .send({ error: "Something went wrong. Please try again." });
  });
  app.addHook("preHandler", async (req) => {
    if (req.routeOptions.url === "/healthz") return;
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) fail(401, "Sign in to continue");
    try {
      req.identity = await auth.verify(token!);
    } catch {
      fail(401, "Please sign in again");
    }
    // Unverified accounts may delete themselves, but cannot access other users or content.
    if (
      !(req.method === "DELETE" && req.routeOptions.url === "/me") &&
      !req.identity!.verified
    )
      fail(403, "Verify your email first");
    const result = await db.query("SELECT deleting FROM users WHERE id=$1", [
      uid(req),
    ]);
    if (result.rows[0]?.deleting)
      fail(
        403,
        "Account deletion is in progress. Contact support if it persists.",
      );
  });
  async function transaction<T>(
    userId: string,
    fn: (c: PoolClient) => Promise<T>,
  ) {
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const user = await c.query(
        "SELECT id FROM users WHERE id=$1 AND NOT deleting FOR UPDATE",
        [userId],
      );
      if (!user.rowCount) fail(409, "Complete your profile first");
      const value = await fn(c);
      await c.query("COMMIT");
      return value;
    } catch (error) {
      await c.query("ROLLBACK");
      throw error;
    } finally {
      c.release();
    }
  }
  async function isBlocked(c: Pool | PoolClient, a: string, b: string) {
    return (
      (
        await c.query(
          "SELECT 1 FROM blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)",
          [a, b],
        )
      ).rowCount! > 0
    );
  }
  async function getHangout(id: string, userId: string) {
    const result = await db.query(
      `${selectHangout()} WHERE h.id=$2 AND ${visible}`,
      [userId, id],
    );
    if (!result.rowCount) fail(404, "Hangout not found");
    return result.rows[0];
  }
  app.get("/healthz", async () => {
    await db.query("SELECT 1");
    return { ok: true };
  });
  const locations = options.locations ?? openMapLocations();
  app.get(
    "/locations/zip/:zip",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req) => {
      const { zip } = z.object({ zip: zipSchema }).parse(req.params);
      return locations.zip(zip);
    },
  );
  app.get(
    "/locations/places",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req) => {
      return locations.search(placeQuerySchema.parse(req.query));
    },
  );
  app.get("/me", async (req) => {
    const result = await db.query(
      'SELECT id, display_name AS "displayName", bio FROM users WHERE id=$1',
      [uid(req)],
    );
    return {
      profile: result.rows[0] ?? null,
      admin: (process.env.ADMIN_UIDS ?? "").split(",").includes(uid(req)),
    };
  });
  app.put("/me", async (req) => {
    const b = profile.parse(req.body);
    const result = await db.query(
      `INSERT INTO users(id,display_name,bio) VALUES($1,$2,$3)
      ON CONFLICT(id) DO UPDATE SET display_name=$2,bio=$3 WHERE NOT users.deleting
      RETURNING id,display_name AS "displayName",bio`,
      [uid(req), b.displayName, b.bio],
    );
    if (!result.rowCount) fail(403, "Account deletion is in progress");
    return result.rows[0];
  });
  app.delete("/me", async (req) => {
    if (Date.now() / 1000 - req.identity!.authTime > 300)
      fail(401, "Sign in again before deleting your account");
    // Mark first to prevent new writes while Firebase and SQL are being deleted.
    await db.query("UPDATE users SET deleting=true WHERE id=$1", [uid(req)]);
    try {
      await auth.deleteUser(uid(req));
    } catch (error) {
      await db.query("UPDATE users SET deleting=false WHERE id=$1", [uid(req)]);
      throw error;
    }
    await db.query("DELETE FROM users WHERE id=$1", [uid(req)]);
    return { deleted: true };
  });
  app.get("/users/:id", async (req) => {
    const { id } = personParam.parse(req.params);
    if (await isBlocked(db, uid(req), id)) fail(404, "Profile not found");
    const result = await db.query(
      'SELECT id,display_name AS "displayName",bio FROM users WHERE id=$1 AND NOT deleting',
      [id],
    );
    if (!result.rowCount) fail(404, "Profile not found");
    // Participation is private to the account owner; others see only hosted public hangouts.
    const hangouts = await db.query(
      `${selectHangout()} WHERE ${visible} AND h.cancelled_at IS NULL AND h.ends_at>now()
      AND (h.host_id=$2 OR ($1=$2 AND EXISTS(SELECT 1 FROM attendees a WHERE a.hangout_id=h.id AND a.user_id=$2))) ORDER BY h.starts_at LIMIT 100`,
      [uid(req), id],
    );
    return { ...result.rows[0], hangouts: hangouts.rows };
  });
  app.get("/hangouts/nearby", async (req) => {
    const b = z
      .object({
        lat: z.coerce.number().min(-90).max(90),
        lng: z.coerce.number().min(-180).max(180),
        radius: z.coerce.number().min(100).max(50000).default(5000),
      })
      .parse(req.query);
    const result = await db.query(
      `${selectHangout('ST_Distance(h.location,ST_MakePoint($3,$2)::geography)/1609.344 AS "distanceMiles", ')} WHERE ${visible} AND h.cancelled_at IS NULL AND h.ends_at>now()
      AND ST_DWithin(h.location,ST_MakePoint($3,$2)::geography,$4) ORDER BY "distanceMiles", h.starts_at LIMIT 100`,
      [uid(req), b.lat, b.lng, b.radius],
    );
    return { hangouts: result.rows };
  });
  app.post("/hangouts", async (req, reply) => {
    const b = hangoutInput.parse(req.body);
    const result = await transaction(uid(req), (c) =>
      c.query(
        `INSERT INTO hangouts(host_id,title,description,place_name,location,starts_at,ends_at,max_spots,meeting_address,place_id)
      VALUES($1,$2,$3,$4,ST_MakePoint($6,$5)::geography,$7,$8,$9,$10,$11) RETURNING id`,
        [
          uid(req),
          b.title,
          b.description,
          b.placeName,
          b.latitude,
          b.longitude,
          b.startsAt,
          b.endsAt,
          b.maxSpots,
          b.meetingAddress,
          b.placeId ?? null,
        ],
      ),
    );
    return reply.code(201).send(result.rows[0]);
  });
  app.get("/hangouts/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const h = await getHangout(id, uid(req));
    const attendees = await db.query(
      `SELECT u.id,u.display_name AS "displayName" FROM attendees a JOIN users u ON u.id=a.user_id
      WHERE a.hangout_id=$2 AND NOT u.deleting AND NOT EXISTS(SELECT 1 FROM blocks b WHERE
      (b.blocker_id=$1 AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=$1)) ORDER BY a.joined_at`,
      [uid(req), id],
    );
    return { ...h, attendees: attendees.rows };
  });
  app.post("/hangouts/:id/join", async (req) => {
    const { id } = idParam.parse(req.params);
    return transaction(uid(req), async (c) => {
      const result = await c.query(
        "SELECT * FROM hangouts WHERE id=$1 AND cancelled_at IS NULL AND moderated_at IS NULL AND ends_at>now() FOR UPDATE",
        [id],
      );
      if (!result.rowCount) fail(404, "Hangout is unavailable");
      const h = result.rows[0];
      if (h.host_id === uid(req)) fail(409, "You are already the host");
      if (await isBlocked(c, uid(req), h.host_id))
        fail(404, "Hangout is unavailable");
      if (
        (
          await c.query(
            "SELECT 1 FROM hangout_removals WHERE hangout_id=$1 AND user_id=$2",
            [id, uid(req)],
          )
        ).rowCount
      )
        fail(403, "The host removed you from this hangout");
      if (
        (
          await c.query(
            "SELECT 1 FROM attendees WHERE hangout_id=$1 AND user_id=$2",
            [id, uid(req)],
          )
        ).rowCount
      )
        return { joined: true };
      const count = await c.query(
        "SELECT count(*)::int AS n FROM attendees WHERE hangout_id=$1",
        [id],
      );
      if (h.max_spots !== null && count.rows[0].n >= h.max_spots)
        fail(409, "Hangout is full");
      await c.query("INSERT INTO attendees(hangout_id,user_id) VALUES($1,$2)", [
        id,
        uid(req),
      ]);
      return { joined: true };
    });
  });
  app.delete("/hangouts/:id/join", async (req) => {
    const { id } = idParam.parse(req.params);
    await transaction(uid(req), (c) =>
      c.query("DELETE FROM attendees WHERE hangout_id=$1 AND user_id=$2", [
        id,
        uid(req),
      ]),
    );
    return { joined: false };
  });
  app.post("/hangouts/:id/cancel", async (req) => {
    const { id } = idParam.parse(req.params);
    await transaction(uid(req), async (c) => {
      const result = await c.query(
        "UPDATE hangouts SET cancelled_at=COALESCE(cancelled_at,now()) WHERE id=$1 AND host_id=$2 RETURNING id",
        [id, uid(req)],
      );
      if (!result.rowCount)
        fail(404, "Hangout not found or you are not the host");
    });
    return { cancelled: true };
  });
  app.delete("/hangouts/:id/attendees/:userId", async (req) => {
    const { id, userId } = z
      .object({ id: z.uuid(), userId: z.string().min(1).max(128) })
      .parse(req.params);
    await transaction(uid(req), async (c) => {
      if (
        !(
          await c.query(
            "SELECT 1 FROM hangouts WHERE id=$1 AND host_id=$2 FOR UPDATE",
            [id, uid(req)],
          )
        ).rowCount
      )
        fail(404, "Hangout not found or you are not the host");
      if (userId === uid(req)) fail(400, "Cancel your hangout instead");
      await c.query(
        "INSERT INTO hangout_removals VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, userId],
      );
      await c.query(
        "DELETE FROM attendees WHERE hangout_id=$1 AND user_id=$2",
        [id, userId],
      );
    });
    return { removed: true };
  });
  app.get("/blocks", async (req) => ({
    users: (
      await db.query(
        `SELECT u.id,u.display_name AS "displayName" FROM blocks b JOIN users u ON u.id=b.blocked_id WHERE b.blocker_id=$1`,
        [uid(req)],
      )
    ).rows,
  }));
  app.post("/blocks/:id", async (req) => {
    const { id } = personParam.parse(req.params);
    if (id === uid(req)) fail(400, "You cannot block yourself");
    // Lock both users in a stable order, then their shared hangouts. Joins also lock the acting user.
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const users = await c.query(
        "SELECT id FROM users WHERE id=ANY($1::text[]) AND NOT deleting ORDER BY id FOR UPDATE",
        [[id, uid(req)]],
      );
      if (users.rowCount !== 2) fail(404, "Profile not found");
      await c.query("INSERT INTO blocks VALUES($1,$2) ON CONFLICT DO NOTHING", [
        uid(req),
        id,
      ]);
      await c.query(
        "SELECT id FROM hangouts WHERE host_id=ANY($1::text[]) ORDER BY id FOR UPDATE",
        [[id, uid(req)]],
      );
      await c.query(
        `DELETE FROM attendees a USING hangouts h WHERE a.hangout_id=h.id AND
        ((h.host_id=$1 AND a.user_id=$2) OR (h.host_id=$2 AND a.user_id=$1))`,
        [uid(req), id],
      );
      await c.query("COMMIT");
    } catch (error) {
      await c.query("ROLLBACK");
      throw error;
    } finally {
      c.release();
    }
    return { blocked: true };
  });
  app.delete("/blocks/:id", async (req) => {
    const { id } = personParam.parse(req.params);
    await db.query("DELETE FROM blocks WHERE blocker_id=$1 AND blocked_id=$2", [
      uid(req),
      id,
    ]);
    return { blocked: false };
  });
  app.post("/reports", async (req, reply) => {
    const b = z
      .object({
        hangoutId: z.uuid().optional(),
        userId: z.string().min(1).max(128).optional(),
        reason: z.string().trim().min(5).max(1000),
      })
      .refine(
        (x) => Boolean(x.hangoutId) !== Boolean(x.userId),
        "Choose one report target",
      )
      .parse(req.body);
    await transaction(uid(req), (c) =>
      c.query(
        "INSERT INTO reports(reporter_id,hangout_id,reported_user_id,reason) VALUES($1,$2,$3,$4)",
        [uid(req), b.hangoutId ?? null, b.userId ?? null, b.reason],
      ),
    );
    return reply.code(201).send({ reported: true });
  });
  function admin(req: FastifyRequest) {
    if (
      !(process.env.ADMIN_UIDS ?? "")
        .split(",")
        .filter(Boolean)
        .includes(uid(req))
    )
      fail(403, "Administrator access required");
  }
  app.get("/admin/reports", async (req) => {
    admin(req);
    return {
      reports: (
        await db.query(
          "SELECT * FROM reports WHERE resolved_at IS NULL ORDER BY created_at LIMIT 100",
        )
      ).rows,
    };
  });
  app.post("/admin/reports/:id/resolve", async (req) => {
    admin(req);
    const { id } = idParam.parse(req.params);
    const b = z
      .object({
        action: z.enum(["dismiss", "hide-hangout"]),
        note: z.string().trim().min(1).max(1000),
      })
      .parse(req.body);
    await transaction(uid(req), async (c) => {
      const report = await c.query(
        "SELECT * FROM reports WHERE id=$1 AND resolved_at IS NULL FOR UPDATE",
        [id],
      );
      if (!report.rowCount) fail(404, "Open report not found");
      if (b.action === "hide-hangout") {
        if (!report.rows[0].hangout_id) fail(400, "This report has no hangout");
        await c.query("UPDATE hangouts SET moderated_at=now() WHERE id=$1", [
          report.rows[0].hangout_id,
        ]);
      }
      await c.query(
        "UPDATE reports SET resolved_at=now(),resolution=$2 WHERE id=$1",
        [id, `${b.action}: ${b.note}`],
      );
    });
    return { resolved: true };
  });
  return app;
}
