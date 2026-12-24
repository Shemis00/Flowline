import { describe, expect, it } from "vitest";
import {
  ACTIVITY_LIMIT,
  ActivityText,
  activityIdsToDrop,
  appendActivity,
  latestActivity,
} from "./activity";
import type { ActivityEvent } from "../types";

function event(id: string, time: number, text: string = ActivityText.addedCard): ActivityEvent {
  return { id, actorId: "u", actorName: "Ada", text, time };
}

describe("activity log", () => {
  it("keeps the newest 40 events", () => {
    let events: ActivityEvent[] = [];
    for (let i = 0; i < 45; i++) events = appendActivity(events, event(`e${i}`, i));
    expect(events).toHaveLength(ACTIVITY_LIMIT);
    expect(events[0].id).toBe("e5");
    expect(events.at(-1)?.id).toBe("e44");
  });

  it("drops the oldest ids when the log is over the cap", () => {
    const entries = Array.from({ length: 42 }, (_, i) => ({ id: `e${i}`, time: i }));
    expect(activityIdsToDrop(entries)).toEqual(["e0", "e1"]);
    expect(activityIdsToDrop(entries.slice(0, 10))).toEqual([]);
  });

  it("shows the latest 8 newest-first", () => {
    const events = Array.from({ length: 10 }, (_, i) => event(`e${i}`, i, `line ${i}`));
    const latest = latestActivity(events);
    expect(latest).toHaveLength(8);
    expect(latest.map((item) => item.id)).toEqual(["e9", "e8", "e7", "e6", "e5", "e4", "e3", "e2"]);
  });

  it("uses the phrases the board records", () => {
    expect(ActivityText.createdBoard).toBe("created this board");
    expect(ActivityText.movedCard).toBe("moved a card to another column");
  });
});
