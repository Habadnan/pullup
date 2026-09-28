import Fastify from 'fastify';
import { z } from 'zod';

import { getUserId } from './auth.js';
import { pool } from './db.js';

const app = Fastify({ logger: true });

app.get('/healthz', async () => ({ ok: true }));

const nearbyQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(100).max(50_000).default(5000),
});

app.get('/hangouts/nearby', async (req, reply) => {
  const parsed = nearbyQuery.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.issues });
  const { lat, lng, radius } = parsed.data;

  const { rows } = await pool.query(
    `SELECT h.id, h.title, h.description, h.place_name,
            ST_Y(h.location::geometry) AS latitude, ST_X(h.location::geometry) AS longitude,
            h.starts_at, h.ends_at, h.max_spots,
            (SELECT count(*) FROM attendees a WHERE a.hangout_id = h.id)::int AS attendee_count,
            ST_Distance(h.location, ST_MakePoint($2, $1)::geography) AS distance_meters
       FROM hangouts h
      WHERE h.ends_at > now()
        AND h.visibility = 'public'
        AND ST_DWithin(h.location, ST_MakePoint($2, $1)::geography, $3)
      ORDER BY h.starts_at, distance_meters
      LIMIT 50`,
    [lat, lng, radius],
  );

  return {
    hangouts: rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      placeName: r.place_name,
      latitude: r.latitude,
      longitude: r.longitude,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      spotsLeft: r.max_spots === null ? null : Math.max(r.max_spots - r.attendee_count, 0),
      attendeeCount: r.attendee_count,
      distanceMeters: Math.round(r.distance_meters),
    })),
  };
});

const createHangoutBody = z
  .object({
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    placeName: z.string().trim().min(1).max(120),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    maxSpots: z.number().int().positive().optional(),
    visibility: z.enum(['public', 'campus']).default('public'),
  })
  .refine((b) => b.endsAt > b.startsAt, { message: 'endsAt must be after startsAt' });

app.post('/hangouts', async (req, reply) => {
  const userId = getUserId(req);
  if (!userId) return reply.code(401).send({ error: 'Unauthorized' });

  const parsed = createHangoutBody.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.issues });
  const b = parsed.data;

  const { rows } = await pool.query(
    `INSERT INTO hangouts (host_id, title, description, place_name, location, starts_at, ends_at, max_spots, visibility)
     VALUES ($1, $2, $3, $4, ST_MakePoint($6, $5)::geography, $7, $8, $9, $10)
     RETURNING id`,
    [userId, b.title, b.description ?? null, b.placeName, b.latitude, b.longitude, b.startsAt, b.endsAt, b.maxSpots ?? null, b.visibility],
  );
  // TODO(week 3): enqueue a Cloud Tasks job to fire at ends_at, and publish "hangout.created" to Pub/Sub.
  return reply.code(201).send({ id: rows[0].id });
});

// Joining is transactional: the hangout row is locked so two people can't both take the last spot.
app.post<{ Params: { id: string } }>('/hangouts/:id/join', async (req, reply) => {
  const userId = getUserId(req);
  if (!userId) return reply.code(401).send({ error: 'Unauthorized' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const hangout = await client.query(
      'SELECT max_spots FROM hangouts WHERE id = $1 AND ends_at > now() FOR UPDATE',
      [req.params.id],
    );
    if (hangout.rowCount === 0) {
      await client.query('ROLLBACK');
      return reply.code(404).send({ error: 'Hangout not found or already over' });
    }
    const maxSpots: number | null = hangout.rows[0].max_spots;
    if (maxSpots !== null) {
      const { rows } = await client.query(
        'SELECT count(*)::int AS n FROM attendees WHERE hangout_id = $1',
        [req.params.id],
      );
      if (rows[0].n >= maxSpots) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'Hangout is full' });
      }
    }
    await client.query(
      'INSERT INTO attendees (hangout_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.params.id, userId],
    );
    await client.query('COMMIT');
    // TODO(week 3): publish "hangout.joined" to Pub/Sub so the host gets a push notification.
    return { joined: true };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

const port = Number(process.env.PORT ?? 8080);
await app.listen({ port, host: '0.0.0.0' });
