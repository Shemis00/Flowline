import { describe, expect, it } from "vitest";
import { resolveFirebaseConfig } from "./index";

const complete = {
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_PROJECT_ID: "flowline",
  VITE_FIREBASE_DATABASE_URL: "https://flowline-default-rtdb.europe-west1.firebasedatabase.app",
  VITE_FIREBASE_AUTH_DOMAIN: "flowline.firebaseapp.com",
  VITE_FIREBASE_APP_ID: "1:123:web:abc",
};

describe("resolveFirebaseConfig", () => {
  it("returns null unless all five Firebase values are set", () => {
    expect(resolveFirebaseConfig({})).toBeNull();
    expect(resolveFirebaseConfig({ VITE_FIREBASE_API_KEY: "key" })).toBeNull();
    expect(resolveFirebaseConfig({ VITE_FIREBASE_PROJECT_ID: "proj" })).toBeNull();
    expect(
      resolveFirebaseConfig({
        VITE_FIREBASE_API_KEY: "key",
        VITE_FIREBASE_PROJECT_ID: "flowline",
      }),
    ).toBeNull();
    expect(resolveFirebaseConfig({ ...complete, VITE_FIREBASE_APP_ID: "  " })).toBeNull();
  });

  it("returns the five values when every one is set", () => {
    expect(resolveFirebaseConfig(complete)).toEqual({
      apiKey: "key",
      projectId: "flowline",
      databaseURL: "https://flowline-default-rtdb.europe-west1.firebasedatabase.app",
      authDomain: "flowline.firebaseapp.com",
      appId: "1:123:web:abc",
    });
  });
});
