import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, type Auth } from "firebase/auth";
// Firebase exposes this in its React Native entry; its default TypeScript entry omits it.
// @ts-expect-error Metro resolves the documented React Native export.
import { getReactNativePersistence } from "firebase/auth";
import { Platform } from "react-native";

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
export const configured =
  Object.values(config).every(Boolean) &&
  Boolean(process.env.EXPO_PUBLIC_API_URL);
let instance: Auth | null = null;
export function auth(): Auth {
  if (!configured) throw new Error("PullUp is not configured yet.");
  if (instance) return instance;
  const app = getApps().length ? getApp() : initializeApp(config);
  instance =
    Platform.OS === "web"
      ? getAuth(app)
      : initializeAuth(app, {
          persistence: getReactNativePersistence(AsyncStorage),
        });
  return instance;
}
