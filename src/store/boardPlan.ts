import type { MemberRole } from "../types";
import { ActivityText } from "../lib/activity";

export interface BoardWrite {
  path: string;
  /** Null deletes the path. */
  value: unknown;
}

/**
 * Owner creation is one path at a time. Realtime Database rules cannot see
 * other paths in the same update, so ownerId has to exist before title,
 * the invite code, the member row, and everything after it.
 */
export function ownerBoardWrites(input: {
  boardId: string;
  uid: string;
  name: string;
  title: string;
  code: string;
  now: number;
  columns: { id: string; title: string; order: number }[];
  activityId: string;
}): BoardWrite[] {
  const { boardId, uid, name, title, code, now, columns, activityId } = input;
  return [
    { path: `boards/${boardId}/ownerId`, value: uid },
    { path: `boards/${boardId}/title`, value: title },
    { path: `boards/${boardId}/inviteCode`, value: code },
    { path: `boards/${boardId}/createdAt`, value: now },
    {
      path: `boards/${boardId}/members/${uid}`,
      value: { role: "owner" satisfies MemberRole, name, createdAt: now },
    },
    ...columns.map((column) => ({
      path: `boards/${boardId}/columns/${column.id}`,
      value: { title: column.title, order: column.order },
    })),
    { path: `userBoards/${uid}/${boardId}`, value: { title, role: "owner" satisfies MemberRole } },
    { path: `inviteCodes/${code}`, value: { boardId } },
    {
      path: `boards/${boardId}/activity/${activityId}`,
      value: {
        actorId: uid,
        actorName: name,
        text: ActivityText.createdBoard,
        time: now,
      },
    },
  ];
}

/**
 * Joining is two writes, then a delete. The member rule can see the join
 * proof only after that first write has committed.
 * userBoards is a separate index write once the member row exists.
 */
export function memberJoinWrites(input: {
  boardId: string;
  uid: string;
  name: string;
  code: string;
  title: string;
  now: number;
}): BoardWrite[] {
  const { boardId, uid, name, code, title, now } = input;
  return [
    { path: `boards/${boardId}/join/${uid}`, value: code },
    {
      path: `boards/${boardId}/members/${uid}`,
      value: { role: "member" satisfies MemberRole, name, createdAt: now },
    },
    { path: `boards/${boardId}/join/${uid}`, value: null },
    { path: `userBoards/${uid}/${boardId}`, value: { title, role: "member" satisfies MemberRole } },
  ];
}
