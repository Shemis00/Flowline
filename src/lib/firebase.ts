import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import type { FirebaseConfig } from "../store";

const APP_NAME = "flowline";

export function getFirebaseApp(config: FirebaseConfig): FirebaseApp {
  const existing = getApps().find((app) => app.name === APP_NAME);
  if (existing) return existing;
  return initializeApp(
    {
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      databaseURL: config.databaseURL,
      appId: config.appId,
    },
    APP_NAME,
  );
}
