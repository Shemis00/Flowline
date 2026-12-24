import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const rules = JSON.parse(readFileSync("database.rules.json", "utf8")).rules;
const firebase = JSON.parse(readFileSync("firebase.json", "utf8"));

describe("database rules", () => {
  it("rejects every read and write from the root", () => {
    expect(rules[".read"]).toBe(false);
    expect(rules[".write"]).toBe(false);
  });

  it("keeps invite codes unlisted and boards private", () => {
    expect(rules.inviteCodes[".read"]).toBe(false);
    expect(rules.inviteCodes.$code[".read"]).toContain("auth != null");
    expect(rules.boards[".read"]).toBe(false);
    expect(rules.boards.$boardId[".read"]).toContain("auth.uid");
    expect(rules.boards.$boardId[".read"]).toContain("members");
    expect(rules.boards.$boardId[".read"]).toContain("general");
    expect(rules.boards.$boardId.members.$uid[".write"]).toContain("demo-maya");
    expect(rules.boards.$boardId.members.$uid[".write"]).toContain("$boardId != 'general'");
    expect(rules.boards.$boardId[".write"]).toContain("general");
    expect(rules.boards.$boardId.activity.$eventId.actorId[".validate"]).toContain("demo-maya");
    expect(rules.users.$uid[".read"]).toContain("auth.uid == $uid");
    expect(rules.userBoards.$uid[".read"]).toContain("auth.uid == $uid");
  });

  it("lets a member join only while their invite proof matches", () => {
    const join = rules.boards.$boardId.join.$uid[".write"] as string;
    const members = rules.boards.$boardId.members.$uid[".write"] as string;
    expect(join).toContain("inviteCode");
    expect(members).toContain("join");
    expect(members).toContain("member");
    expect(rules.boards.$boardId.cards.$cardId.assigneeId[".validate"]).toContain("members");
  });
});

describe("firebase.json auth providers", () => {
  it("declares email/password and Google", () => {
    expect(firebase.auth.providers.emailPassword).toBe(true);
    expect(firebase.auth.providers.googleSignIn).toBeTypeOf("object");
    expect(firebase.database.rules).toBe("database.rules.json");
  });
});
