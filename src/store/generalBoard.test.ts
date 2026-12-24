import { describe, expect, it } from "vitest";
import { DEMO_MEMBERS, GENERAL_BOARD_TITLE, generalBoardSeed } from "./generalBoard";

describe("general board seed", () => {
  it("fills every column and assigns cards to the sample teammates", () => {
    const seed = generalBoardSeed(1_700_000_000_000, new Date("2026-12-24T12:00:00"));
    const memberIds = new Set<string>(DEMO_MEMBERS.map((member) => member.id));

    expect(GENERAL_BOARD_TITLE).toBe("General");
    expect(seed.columns.map((column) => column.title)).toEqual(["To Do", "In Progress", "Done"]);
    for (const column of seed.columns) {
      expect(seed.cards.some((card) => card.columnId === column.id)).toBe(true);
    }
    expect(seed.cards.some((card) => card.assigneeId && memberIds.has(card.assigneeId))).toBe(true);
    expect(seed.cards.every((card) => !card.assigneeId || memberIds.has(card.assigneeId))).toBe(true);
    expect(seed.activity.some((event) => event.text === "created this board")).toBe(true);
    expect(seed.activity.every((event) => memberIds.has(event.actorId))).toBe(true);
  });
});
