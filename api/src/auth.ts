import type { FastifyRequest } from 'fastify';

// TODO(week 1): verify the Identity Platform ID token from the Authorization header
// (firebase-admin `verifyIdToken`) and return its uid.
// Until then, local development can act as a user via the x-dev-user header.
export function getUserId(req: FastifyRequest): string | null {
  if (process.env.NODE_ENV !== 'production') {
    const devUser = req.headers['x-dev-user'];
    if (typeof devUser === 'string' && devUser.length > 0) return devUser;
  }
  return null;
}
