/** Name captured before createUserWithEmailAndPassword resolves the auth listener. */
let stagedName: string | null = null;

export function stageAccountName(name: string) {
  stagedName = name.trim();
}

export function clearStagedAccountName() {
  stagedName = null;
}

export function accountNameFrom(user: { displayName?: string | null; email?: string | null }): string {
  const staged = stagedName?.trim();
  const fromAuth = user.displayName?.trim();
  const fromEmail = user.email?.split("@")[0]?.trim();
  const name = staged || fromAuth || fromEmail || "Teammate";
  return name.slice(0, 60);
}
