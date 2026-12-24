export const AuthCopy = {
  name: "Add your name so teammates know who joined.",
  email: "Enter an email address like name@example.com.",
  password: "Password must be at least 6 characters.",
  credentials: "Those credentials don’t match an account.",
  emailInUse: "An account already exists with that email.",
  popupClosed: "The Google window was closed before signing in.",
  providerDisabled: "That sign-in method is turned off for this project.",
  apiKey: "Firebase rejected the API key.",
  generic: "Something went wrong. Try again.",
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function firebaseCode(error: unknown): string {
  if (typeof error === "object" && error && "code" in error && error.code != null) {
    return String(error.code);
  }
  return "";
}

/** Map Firebase Auth failures to a sentence. Never return the raw SDK text. */
export function authErrorMessage(error: unknown): string {
  const code = firebaseCode(error);
  if (code.includes("api-key")) return AuthCopy.apiKey;
  switch (code) {
    case "auth/invalid-email":
    case "auth/missing-email":
      return AuthCopy.email;
    case "auth/weak-password":
    case "auth/missing-password":
      return AuthCopy.password;
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      return AuthCopy.credentials;
    case "auth/email-already-in-use":
    case "auth/account-exists-with-different-credential":
      return AuthCopy.emailInUse;
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return AuthCopy.popupClosed;
    case "auth/operation-not-allowed":
      return AuthCopy.providerDisabled;
    case "auth/popup-blocked":
      return "The browser blocked the Google window. Allow popups and try again.";
    case "auth/network-request-failed":
      return "Couldn’t reach Firebase. Check your connection and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    default:
      return AuthCopy.generic;
  }
}

export function userFacingError(error: unknown): string {
  if (error instanceof AppError) return error.message;
  const code = firebaseCode(error);
  if (code === "PERMISSION_DENIED" || code.endsWith("permission-denied")) {
    return "You don’t have access to do that.";
  }
  const authMessage = authErrorMessage(error);
  if (code.startsWith("auth/") || code.includes("api-key")) return authMessage;
  return AuthCopy.generic;
}

export function validateAuthForm(input: {
  mode: "sign-in" | "create";
  name?: string;
  email: string;
  password: string;
}): string | null {
  if (input.mode === "create" && !input.name?.trim()) return AuthCopy.name;
  if (!EMAIL_PATTERN.test(input.email.trim())) return AuthCopy.email;
  if (input.password.length < 6) return AuthCopy.password;
  return null;
}
