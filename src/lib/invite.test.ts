import { describe, expect, it, vi } from "vitest";
import {
  captureInviteFromSearch,
  clearPendingInvite,
  createInviteCode,
  hrefWithoutInvite,
  inviteLink,
  parseInviteCode,
  readPendingInvite,
} from "./invite";

describe("invite codes", () => {
  it("builds 32 hex characters from 16 random bytes", () => {
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
      const bytes = array as Uint8Array;
      for (let i = 0; i < bytes.length; i++) bytes[i] = i;
      return array;
    });

    expect(createInviteCode()).toBe("000102030405060708090a0b0c0d0e0f");
    expect(spy.mock.calls[0][0]).toBeInstanceOf(Uint8Array);
    expect((spy.mock.calls[0][0] as Uint8Array).length).toBe(16);
    spy.mockRestore();
  });

  it("parses a raw code or an invite link", () => {
    const code = "0123456789abcdef0123456789abcdef";
    expect(parseInviteCode(code)).toBe(code);
    expect(parseInviteCode(code.toUpperCase())).toBe(code);
    expect(parseInviteCode(inviteLink(code, "https://flowline.app", "/board"))).toBe(code);
    expect(parseInviteCode("https://flowline.app/app?stay=1&invite=" + code)).toBe(code);
    expect(parseInviteCode("nope")).toBeNull();
    expect(parseInviteCode("0123")).toBeNull();
  });

  it("remembers a code from the address through later reads", () => {
    const code = "abcdef0123456789abcdef0123456789";
    expect(captureInviteFromSearch(`?invite=${code}&x=1`)).toBe(code);
    expect(readPendingInvite()).toBe(code);
    expect(captureInviteFromSearch("")).toBe(code);
    clearPendingInvite();
    expect(readPendingInvite()).toBeNull();
  });

  it("removes only the invite parameter from the address", () => {
    expect(hrefWithoutInvite("https://flowline.app/app?invite=abcdef0123456789abcdef0123456789&tab=1#top")).toBe(
      "/app?tab=1#top",
    );
  });
});
