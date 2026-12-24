import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { authErrorMessage, validateAuthForm } from "../lib/errors";
import { ThemeToggle } from "./ThemeToggle";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="h-full flex flex-col bg-bg">
      <header className="flex items-center justify-end px-4 py-3">
        <ThemeToggle appearance="icon" />
      </header>
      <main className="flex-1 grid place-items-center p-4 overflow-y-auto">{children}</main>
    </div>
  );
}

export function SessionSplash({ label }: { label: string }) {
  return (
    <AuthShell>
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandMark />
        <p className="m-0 text-sm text-dim">{label}</p>
      </div>
    </AuthShell>
  );
}

function BrandMark() {
  return (
    <div className="flex flex-col items-center gap-2">
      <span
        aria-hidden
        className="w-11 h-11 grid place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent2 text-white shadow-[0_8px_24px_rgb(157_123_255/0.35)]"
      >
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M4 7h13" />
          <path d="M4 12h9" />
          <path d="M4 17h13" />
          <path d="M17 4l3 3-3 3" />
          <path d="M17 14l3 3-3 3" />
        </svg>
      </span>
      <h1 className="m-0 text-2xl font-semibold bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
        Flowline
      </h1>
    </div>
  );
}

interface Props {
  initialError?: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (name: string, email: string, password: string) => Promise<void>;
  onGoogle: () => Promise<void>;
}

export function AuthScreen({ initialError = null, onSignIn, onCreateAccount, onGoogle }: Props) {
  const [mode, setMode] = useState<"sign-in" | "create">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  const switchMode = (next: "sign-in" | "create") => {
    setMode(next);
    setError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateAuthForm({ mode, name, email, password });
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "create") await onCreateAccount(name, email, password);
      else await onSignIn(email, password);
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      await onGoogle();
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const formLabel = mode === "sign-in" ? "Sign in" : "Create account";

  return (
    <AuthShell>
      <div className="w-full max-w-[420px] bg-surface border border-line rounded-2xl shadow-lift p-5 sm:p-6 flex flex-col gap-4">
        <BrandMark />
        <p className="m-0 text-center text-sm text-dim">Sign in to open your boards.</p>

        <div role="tablist" aria-label="Account" className="grid grid-cols-2 gap-1 bg-surface2 border border-line rounded-xl p-1">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sign-in"}
            className={`rounded-lg py-1.5 text-[13px] font-semibold cursor-pointer border-none ${
              mode === "sign-in" ? "bg-surface text-ink shadow-card" : "bg-transparent text-dim"
            }`}
            onClick={() => switchMode("sign-in")}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "create"}
            className={`rounded-lg py-1.5 text-[13px] font-semibold cursor-pointer border-none ${
              mode === "create" ? "bg-surface text-ink shadow-card" : "bg-transparent text-dim"
            }`}
            onClick={() => switchMode("create")}
          >
            Create account
          </button>
        </div>

        <form aria-label={formLabel} className="flex flex-col gap-3" noValidate onSubmit={submit}>
          {mode === "create" && (
            <label className="flex flex-col gap-[5px]">
              <span className="field-label">Name</span>
              <input
                className="field-input"
                name="name"
                autoComplete="name"
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          <label className="flex flex-col gap-[5px]">
            <span className="field-label">Email</span>
            <input
              className="field-input"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-[5px]">
            <span className="field-label">Password</span>
            <input
              className="field-input"
              name="password"
              type="password"
              autoComplete={mode === "create" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="m-0 text-[13px] text-danger-text">
              {error}
            </p>
          )}
          <button className="btn btn-primary w-full py-2 disabled:opacity-60" type="submit" disabled={busy}>
            {formLabel}
          </button>
        </form>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-dim">
          <span className="flex-1 h-px bg-line" />
          or
          <span className="flex-1 h-px bg-line" />
        </div>

        <button className="btn w-full py-2" type="button" disabled={busy} onClick={() => void google()}>
          Continue with Google
        </button>
      </div>
    </AuthShell>
  );
}
