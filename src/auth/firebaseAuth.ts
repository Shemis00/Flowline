import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type Auth,
} from "firebase/auth";
import { clearStagedAccountName, stageAccountName } from "../lib/profileName";

export async function signInWithEmail(auth: Auth, email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function createEmailAccount(auth: Auth, name: string, email: string, password: string) {
  const trimmed = name.trim();
  stageAccountName(trimmed);
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try {
      await updateProfile(credential.user, { displayName: trimmed });
    } catch {
      // users/{uid} still receives the staged name after sign-in.
    }
  } catch (error) {
    clearStagedAccountName();
    throw error;
  }
}

export async function signInWithGoogleAccount(auth: Auth) {
  await signInWithPopup(auth, new GoogleAuthProvider());
}
