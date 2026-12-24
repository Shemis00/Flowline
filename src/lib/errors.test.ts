import { describe, expect, it } from "vitest";
import { AuthCopy, authErrorMessage, validateAuthForm } from "./errors";

describe("auth errors", () => {
  it("names the failure instead of echoing Firebase", () => {
    const cases: [string, string][] = [
      ["auth/invalid-email", AuthCopy.email],
      ["auth/weak-password", AuthCopy.password],
      ["auth/invalid-credential", AuthCopy.credentials],
      ["auth/wrong-password", AuthCopy.credentials],
      ["auth/user-not-found", AuthCopy.credentials],
      ["auth/email-already-in-use", AuthCopy.emailInUse],
      ["auth/popup-closed-by-user", AuthCopy.popupClosed],
      ["auth/cancelled-popup-request", AuthCopy.popupClosed],
      ["auth/operation-not-allowed", AuthCopy.providerDisabled],
      ["auth/invalid-api-key", AuthCopy.apiKey],
      ["auth/api-key-not-valid.-please-pass-a-valid-api-key.", AuthCopy.apiKey],
    ];

    for (const [code, message] of cases) {
      const raw = `Firebase: Error (${code}).`;
      const text = authErrorMessage({ code, message: raw });
      expect(text).toBe(message);
      expect(text).not.toContain("Firebase: Error");
      expect(text).not.toContain(code);
    }
  });

  it("hides unknown Firebase text", () => {
    const text = authErrorMessage({
      code: "auth/internal-error",
      message: "Firebase: Error (auth/internal-error).",
    });
    expect(text).toBe(AuthCopy.generic);
    expect(text).not.toContain("Firebase");
  });
});

describe("validateAuthForm", () => {
  it("requires a name only when creating an account", () => {
    expect(
      validateAuthForm({ mode: "create", name: "  ", email: "ada@example.com", password: "secret" }),
    ).toBe(AuthCopy.name);
    expect(
      validateAuthForm({ mode: "sign-in", name: "", email: "ada@example.com", password: "secret" }),
    ).toBeNull();
  });

  it("rejects a bad email and a short password", () => {
    expect(
      validateAuthForm({ mode: "sign-in", email: "ada@", password: "secret" }),
    ).toBe(AuthCopy.email);
    expect(
      validateAuthForm({ mode: "create", name: "Ada", email: "ada@example.com", password: "short" }),
    ).toBe(AuthCopy.password);
  });
});
