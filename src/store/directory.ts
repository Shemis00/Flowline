import { get, push, ref, remove, set, type Database } from "firebase/database";
import { DEFAULT_COLUMNS } from "./seed";
import { ORDER_GAP } from "../lib/order";
import { AppError, firebaseCode, userFacingError } from "../lib/errors";
import { createInviteCode, parseInviteCode } from "../lib/invite";
import { accountNameFrom, clearStagedAccountName } from "../lib/profileName";
import type { MemberRole } from "../types";
import { memberJoinWrites, ownerBoardWrites } from "./boardPlan";
import { ensureGeneralBoard, GENERAL_BOARD_ID } from "./generalBoard";

export interface AccountProfile {
  uid: string;
  name: string;
  email: string;
}

export interface OpenedBoard {
  id: string;
  title: string;
  role: MemberRole;
}

/** First board for a new account, e.g. "Ada's Board". Titles are capped at 80 characters. */
export function defaultBoardTitle(name: string): string {
  const trimmed = name.trim() || "My";
  return `${trimmed}'s Board`.slice(0, 80);
}

export function lastBoardKey(uid: string): string {
  return `flowline-last-board:${uid}`;
}

export function pickBoardId(input: {
  currentId: string | null;
  openedId: string | null;
  savedId: string | null;
  boards: { id: string }[];
  skip?: string[];
}): string | null {
  const skip = new Set(input.skip ?? []);
  const boards = input.boards.filter((board) => !skip.has(board.id));
  if (input.currentId && !skip.has(input.currentId)) return input.currentId;
  if (input.openedId && !skip.has(input.openedId)) return input.openedId;
  if (input.savedId && boards.some((board) => board.id === input.savedId)) return input.savedId;
  if (boards.some((board) => board.id === GENERAL_BOARD_ID)) return GENERAL_BOARD_ID;
  return boards[0]?.id ?? null;
}

async function applyWrites(db: Database, writes: { path: string; value: unknown }[]) {
  for (const write of writes) {
    const target = ref(db, write.path);
    if (write.value === null) await remove(target);
    else await set(target, write.value);
  }
}

export async function ensureProfile(
  db: Database,
  user: { uid: string; displayName?: string | null; email?: string | null },
): Promise<AccountProfile> {
  const name = accountNameFrom(user);
  const email = user.email?.trim() ?? "";
  const userRef = ref(db, `users/${user.uid}`);
  const snap = await get(userRef);
  if (!snap.exists()) {
    const payload: { name: string; createdAt: number; email?: string } = {
      name,
      createdAt: Date.now(),
    };
    if (email) payload.email = email;
    await set(userRef, payload);
    clearStagedAccountName();
    return { uid: user.uid, name, email };
  }
  clearStagedAccountName();
  const stored = snap.val() as { name?: string; email?: string };
  return {
    uid: user.uid,
    name: stored.name?.trim() || name,
    email: stored.email ?? email,
  };
}

export async function createBoard(
  db: Database,
  profile: AccountProfile,
  title: string,
): Promise<OpenedBoard> {
  const trimmed = title.trim();
  if (!trimmed) throw new AppError("Name the board first.");

  const boardId = push(ref(db, "boards")).key;
  const activityId = boardId ? push(ref(db, `boards/${boardId}/activity`)).key : null;
  if (!boardId || !activityId) throw new AppError("Couldn’t start a new board.");

  const inviteCode = createInviteCode();
  const now = Date.now();
  const columns = DEFAULT_COLUMNS.map((columnTitle, index) => ({
    id: `col-${index}`,
    title: columnTitle,
    order: (index + 1) * ORDER_GAP,
  }));
  const writes = ownerBoardWrites({
    boardId,
    uid: profile.uid,
    name: profile.name,
    title: trimmed.slice(0, 80),
    code: inviteCode,
    now,
    columns,
    activityId,
  });

  try {
    await applyWrites(db, writes);
  } catch (error) {
    await remove(ref(db, `inviteCodes/${inviteCode}`)).catch(() => undefined);
    await remove(ref(db, `userBoards/${profile.uid}/${boardId}`)).catch(() => undefined);
    await remove(ref(db, `boards/${boardId}`)).catch(() => undefined);
    throw error;
  }

  return { id: boardId, title: trimmed.slice(0, 80), role: "owner" };
}

function isPermissionDenied(error: unknown): boolean {
  const code = firebaseCode(error);
  return code === "PERMISSION_DENIED" || code.endsWith("permission-denied");
}

export async function joinBoard(
  db: Database,
  profile: AccountProfile,
  codeInput: string,
): Promise<OpenedBoard> {
  const code = parseInviteCode(codeInput);
  if (!code) throw new AppError("That invite code doesn’t look right.");

  const codeSnap = await get(ref(db, `inviteCodes/${code}`));
  const boardId = codeSnap.val()?.boardId;
  if (!codeSnap.exists() || typeof boardId !== "string" || !boardId) {
    throw new AppError("That invite doesn’t match a board.");
  }

  const indexRef = ref(db, `userBoards/${profile.uid}/${boardId}`);
  const indexSnap = await get(indexRef);
  if (indexSnap.exists()) {
    try {
      const title = (await get(ref(db, `boards/${boardId}/title`))).val();
      if (typeof title === "string" && title) {
        await remove(ref(db, `boards/${boardId}/join/${profile.uid}`)).catch(() => undefined);
        const role: MemberRole = indexSnap.val()?.role === "owner" ? "owner" : "member";
        return { id: boardId, title, role };
      }
    } catch (error) {
      if (!isPermissionDenied(error)) throw error;
      await remove(indexRef).catch(() => undefined);
    }
  }

  const now = Date.now();
  const joining = memberJoinWrites({
    boardId,
    uid: profile.uid,
    name: profile.name,
    code,
    title: "Board",
    now,
  });
  // Proof first, then the member row. Rules cannot see both in one update.
  await applyWrites(db, [joining[0]]);
  try {
    await applyWrites(db, [joining[1]]);
  } catch (error) {
    const memberSnap = await get(ref(db, `boards/${boardId}/members/${profile.uid}`)).catch(() => null);
    if (!memberSnap?.exists()) {
      await remove(ref(db, `boards/${boardId}/join/${profile.uid}`)).catch(() => undefined);
      throw error;
    }
  }

  const titleValue = (await get(ref(db, `boards/${boardId}/title`))).val();
  const title = typeof titleValue === "string" && titleValue ? titleValue : "Board";
  const roleValue = (await get(ref(db, `boards/${boardId}/members/${profile.uid}/role`))).val();
  const role: MemberRole = roleValue === "owner" ? "owner" : "member";
  const finished = memberJoinWrites({
    boardId,
    uid: profile.uid,
    name: profile.name,
    code,
    title,
    now,
  });
  await applyWrites(db, finished.slice(2));
  return { id: boardId, title, role };
}

export async function deleteOwnedBoard(db: Database, uid: string, boardId: string): Promise<void> {
  const snap = await get(ref(db, `boards/${boardId}`));
  const value = snap.val() as { ownerId?: string; inviteCode?: string } | null;
  if (!value || value.ownerId !== uid) {
    throw new AppError("Only the owner can delete this board.");
  }
  if (typeof value.inviteCode === "string" && value.inviteCode) {
    await remove(ref(db, `inviteCodes/${value.inviteCode}`));
  }
  await remove(ref(db, `userBoards/${uid}/${boardId}`));
  await remove(ref(db, `boards/${boardId}`));
}

const bootstraps = new Map<string, Promise<BootstrapResult>>();

export interface BootstrapResult {
  profile: AccountProfile;
  opened: OpenedBoard | null;
  inviteError: string | null;
}

export function resetAccountBootstrap(uid?: string) {
  if (uid) bootstraps.delete(uid);
  else bootstraps.clear();
}

export function bootstrapAccount(
  db: Database,
  user: { uid: string; displayName?: string | null; email?: string | null },
  pendingInvite: string | null,
  consumeInvite: (opened: OpenedBoard) => void,
): Promise<BootstrapResult> {
  const existing = bootstraps.get(user.uid);
  if (existing) return existing;

  const promise = runBootstrap(db, user, pendingInvite, consumeInvite).catch((error) => {
    bootstraps.delete(user.uid);
    throw error;
  });
  bootstraps.set(user.uid, promise);
  return promise;
}

async function runBootstrap(
  db: Database,
  user: { uid: string; displayName?: string | null; email?: string | null },
  pendingInvite: string | null,
  consumeInvite: (opened: OpenedBoard) => void,
): Promise<BootstrapResult> {
  const profile = await ensureProfile(db, user);
  const indexSnap = await get(ref(db, `userBoards/${profile.uid}`));
  if (!indexSnap.exists()) {
    await createBoard(db, profile, defaultBoardTitle(profile.name));
  }
  await ensureGeneralBoard(db, profile);

  if (!pendingInvite) return { profile, opened: null, inviteError: null };

  try {
    const opened = await joinBoard(db, profile, pendingInvite);
    consumeInvite(opened);
    return { profile, opened, inviteError: null };
  } catch (error) {
    return { profile, opened: null, inviteError: userFacingError(error) };
  }
}
