import type { ActivityEvent } from "../types";

/** Newest events kept on a board. The dashboard shows a shorter slice. */
export const ACTIVITY_LIMIT = 40;
export const DASHBOARD_ACTIVITY_LIMIT = 8;

export const ActivityText = {
  createdBoard: "created this board",
  addedCard: "added a card",
  editedCard: "edited a card",
  deletedCard: "deleted a card",
  movedCard: "moved a card to another column",
  addedColumn: "added a column",
  deletedColumn: "deleted a column",
} as const;

/** Append one event and keep the newest `limit` by insertion order. */
export function appendActivity(
  events: ActivityEvent[],
  event: ActivityEvent,
  limit = ACTIVITY_LIMIT,
): ActivityEvent[] {
  const next = [...events, event];
  if (next.length <= limit) return next;
  return next.slice(next.length - limit);
}

/** Ids of the oldest events that should be removed so `limit` remain. */
export function activityIdsToDrop(
  entries: { id: string; time: number }[],
  limit = ACTIVITY_LIMIT,
): string[] {
  if (entries.length <= limit) return [];
  const sorted = [...entries].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  return sorted.slice(0, sorted.length - limit).map((entry) => entry.id);
}

/** Newest first, for the dashboard feed. */
export function latestActivity(
  events: ActivityEvent[],
  limit = DASHBOARD_ACTIVITY_LIMIT,
): ActivityEvent[] {
  return [...events]
    .sort((a, b) => b.time - a.time || b.id.localeCompare(a.id))
    .slice(0, limit);
}
