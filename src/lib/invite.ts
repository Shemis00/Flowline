const INVITE_KEY = "flowline-pending-invite";
const INVITE_HEX = /^[0-9a-fA-F]{32}$/;

/** 32 hex characters from 16 random bytes. */
export function createInviteCode(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Accept a raw code or a link that contains ?invite=CODE. */
export function parseInviteCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const fromUrl = url.searchParams.get("invite");
    if (fromUrl && INVITE_HEX.test(fromUrl)) return fromUrl.toLowerCase();
  } catch {
    // Not a URL. Fall through to the raw-code check.
  }

  const embedded = trimmed.match(/[?&]invite=([0-9a-fA-F]{32})/);
  if (embedded) return embedded[1].toLowerCase();
  if (INVITE_HEX.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

export function inviteLink(code: string, origin = "http://localhost", pathname = "/"): string {
  const url = new URL(pathname, origin);
  url.search = "";
  url.searchParams.set("invite", code);
  return url.toString();
}

export function readPendingInvite(): string | null {
  const stored = sessionStorage.getItem(INVITE_KEY);
  return stored && INVITE_HEX.test(stored) ? stored.toLowerCase() : null;
}

export function rememberInvite(code: string) {
  sessionStorage.setItem(INVITE_KEY, code.toLowerCase());
}

export function clearPendingInvite() {
  sessionStorage.removeItem(INVITE_KEY);
}

/**
 * Remember ?invite=CODE so it survives the sign-in screen.
 * A later visit with no code keeps the one already stored.
 */
export function captureInviteFromSearch(search: string): string | null {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const fromSearch = new URLSearchParams(query).get("invite");
  const parsed = fromSearch ? parseInviteCode(fromSearch) : null;
  if (parsed) rememberInvite(parsed);
  return parsed ?? readPendingInvite();
}

export function hrefWithoutInvite(href: string): string {
  const url = new URL(href, "http://local");
  url.searchParams.delete("invite");
  const query = url.searchParams.toString();
  return `${url.pathname}${query ? `?${query}` : ""}${url.hash}`;
}

export function stripInviteFromAddress() {
  const next = hrefWithoutInvite(window.location.href);
  window.history.replaceState({}, "", next);
  clearPendingInvite();
}
