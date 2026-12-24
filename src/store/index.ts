import type { BoardStore } from "./types";
import { LocalStore } from "./local";

export type { BoardStore } from "./types";

export type BackendKind = "firebase" | "local";

/** Subset of Vite env keys used to enable Firebase Auth and Realtime Database. */
export type FirebaseEnv = {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_DATABASE_URL?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_APP_ID?: string;
};

export interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  databaseURL: string;
  authDomain: string;
  appId: string;
}

/**
 * Firebase is on only when all five values are set.
 * Anything short of that keeps the localStorage board.
 */
export function resolveFirebaseConfig(env: FirebaseEnv = import.meta.env): FirebaseConfig | null {
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  const databaseURL = env.VITE_FIREBASE_DATABASE_URL?.trim();
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const appId = env.VITE_FIREBASE_APP_ID?.trim();
  if (!apiKey || !projectId || !databaseURL || !authDomain || !appId) return null;
  return { apiKey, projectId, databaseURL, authDomain, appId };
}

/** Browser board used when Firebase is not configured. Signed-in boards are opened after auth. */
export function createStore(): { store: BoardStore; backend: BackendKind } {
  if (resolveFirebaseConfig()) {
    throw new Error("Signed-in boards open after Firebase Auth. createStore() is the local board only.");
  }
  return { store: new LocalStore(), backend: "local" };
}
