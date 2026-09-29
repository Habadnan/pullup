import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";

export type Identity = { uid: string; verified: boolean; authTime: number };
export interface IdentityService {
  verify(token: string): Promise<Identity>;
  deleteUser(uid: string): Promise<void>;
}

export function firebaseIdentity(): IdentityService {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    throw new Error("Auth emulator must never be enabled in production");
  }
  const app =
    getApps()[0] ??
    initializeApp({
      credential: applicationDefault(),
      projectId: process.env.GOOGLE_CLOUD_PROJECT,
    });
  const auth = getAuth(app);
  return {
    async verify(token) {
      const decoded: DecodedIdToken = await auth.verifyIdToken(token, true);
      return {
        uid: decoded.uid,
        verified: decoded.email_verified === true,
        authTime: decoded.auth_time,
      };
    },
    async deleteUser(uid) {
      try {
        await auth.deleteUser(uid);
      } catch (error) {
        if ((error as { code?: string }).code !== "auth/user-not-found")
          throw error;
      }
    },
  };
}
