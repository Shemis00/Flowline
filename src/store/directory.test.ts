import { describe, expect, it } from "vitest";
import { defaultBoardTitle, pickBoardId } from "./directory";

describe("defaultBoardTitle", () => {
  it("names the first board after the signed-in person", () => {
    expect(defaultBoardTitle("Ada")).toBe("Ada's Board");
    expect(defaultBoardTitle("  Grace Hopper  ")).toBe("Grace Hopper's Board");
  });
});

describe("pickBoardId", () => {
  const boards = [
    { id: "mine" },
    { id: "shared" },
  ];

  it("keeps the board already open, including one the list has not caught up to", () => {
    expect(pickBoardId({ currentId: "new", openedId: "shared", savedId: "mine", boards })).toBe("new");
  });

  it("opens an invite before the remembered board", () => {
    expect(pickBoardId({ currentId: null, openedId: "shared", savedId: "mine", boards })).toBe("shared");
  });

  it("remembers the last board for the account", () => {
    expect(pickBoardId({ currentId: null, openedId: null, savedId: "shared", boards })).toBe("shared");
    expect(pickBoardId({ currentId: null, openedId: null, savedId: "missing", boards })).toBe("mine");
  });

  it("skips a board the account can no longer open", () => {
    expect(
      pickBoardId({ currentId: "shared", openedId: "shared", savedId: "shared", boards, skip: ["shared"] }),
    ).toBe("mine");
  });

  it("opens the general board when nothing else is remembered", () => {
    expect(
      pickBoardId({
        currentId: null,
        openedId: null,
        savedId: null,
        boards: [{ id: "mine" }, { id: "general" }],
      }),
    ).toBe("general");
  });
});
