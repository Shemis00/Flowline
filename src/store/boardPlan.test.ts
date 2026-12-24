import { describe, expect, it } from "vitest";
import { ActivityText } from "../lib/activity";
import { memberJoinWrites, ownerBoardWrites } from "./boardPlan";

const code = "0123456789abcdef0123456789abcdef";

describe("board writes", () => {
  it("creates the owner one path at a time, ending with the activity line", () => {
    const writes = ownerBoardWrites({
      boardId: "board-1",
      uid: "ada",
      name: "Ada",
      title: "My board",
      code,
      now: 10,
      columns: [{ id: "col-0", title: "To Do", order: 1024 }],
      activityId: "act-1",
    });

    expect(writes.map((write) => write.path)).toEqual([
      "boards/board-1/ownerId",
      "boards/board-1/title",
      "boards/board-1/inviteCode",
      "boards/board-1/createdAt",
      "boards/board-1/members/ada",
      "boards/board-1/columns/col-0",
      "userBoards/ada/board-1",
      `inviteCodes/${code}`,
      "boards/board-1/activity/act-1",
    ]);
    expect(writes[0].value).toBe("ada");
    expect(writes[4].value).toMatchObject({ role: "owner", name: "Ada" });
    expect(writes[6].value).toEqual({ title: "My board", role: "owner" });
    expect(writes[7].value).toEqual({ boardId: "board-1" });
    expect(writes[8].value).toMatchObject({
      actorId: "ada",
      actorName: "Ada",
      text: ActivityText.createdBoard,
    });
  });

  it("joins with a proof, a member row, then deletes the proof", () => {
    const writes = memberJoinWrites({
      boardId: "board-1",
      uid: "grace",
      name: "Grace",
      code,
      title: "My board",
      now: 20,
    });

    expect(writes.map((write) => [write.path, write.value])).toEqual([
      [`boards/board-1/join/grace`, code],
      [
        "boards/board-1/members/grace",
        { role: "member", name: "Grace", createdAt: 20 },
      ],
      ["boards/board-1/join/grace", null],
      ["userBoards/grace/board-1", { title: "My board", role: "member" }],
    ]);
  });
});
