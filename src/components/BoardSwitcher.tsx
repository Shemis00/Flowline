import { useEffect, useRef, useState, type FormEvent } from "react";
import type { MemberRole } from "../types";
import { userFacingError } from "../lib/errors";

export interface BoardSummary {
  id: string;
  title: string;
  role: MemberRole;
}

interface Props {
  boards: BoardSummary[];
  currentId: string | null;
  currentTitle: string;
  onSelect: (boardId: string) => void;
  onCreate: (title: string) => Promise<void>;
  onJoin: (code: string) => Promise<void>;
  /** Keep the menu open while the walkthrough is pointing at it. */
  keepOpen?: boolean;
}

export function BoardSwitcher({
  boards,
  currentId,
  currentTitle,
  onSelect,
  onCreate,
  onJoin,
  keepOpen = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (keepOpen) setOpen(true);
    else setOpen(false);
  }, [keepOpen]);

  useEffect(() => {
    if (!open || keepOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open, keepOpen]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setOpen(false);
    } catch (caught) {
      setError(userFacingError(caught));
    } finally {
      setBusy(false);
    }
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Name the board first.");
      return;
    }
    void run(async () => {
      await onCreate(trimmed);
      setTitle("");
    });
  };

  const join = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError("That invite code doesn’t look right.");
      return;
    }
    void run(async () => {
      await onJoin(trimmed);
      setCode("");
    });
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        className="btn max-w-[220px]"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tour="board-switcher"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="truncate">{currentTitle}</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Boards"
          data-tour="board-menu"
          className="absolute z-30 top-full left-0 mt-1 w-[min(18rem,calc(100vw-1.5rem))] bg-surface border border-line rounded-xl shadow-lift p-2 flex flex-col gap-2"
        >
          <ul className="list-none m-0 p-0 flex flex-col gap-1 max-h-48 overflow-y-auto" aria-label="Your boards">
            {boards.map((board) => (
              <li key={board.id}>
                <button
                  type="button"
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] cursor-pointer border-none ${
                    board.id === currentId ? "bg-accent-soft text-accent" : "bg-transparent text-ink hover:bg-surface2"
                  }`}
                  aria-current={board.id === currentId ? "true" : undefined}
                  onClick={() => {
                    onSelect(board.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex-1 truncate">{board.title}</span>
                  <span className="text-[11px] uppercase tracking-wide text-dim">
                    {board.role === "owner" ? "Owner" : "Member"}
                  </span>
                </button>
              </li>
            ))}
            {boards.length === 0 && <li className="text-xs text-dim px-2 py-1">No boards yet.</li>}
          </ul>

          <form className="flex gap-1.5" onSubmit={create}>
            <input
              className="field-input"
              placeholder="New board name"
              maxLength={80}
              value={title}
              aria-label="New board name"
              onChange={(event) => setTitle(event.target.value)}
            />
            <button className="btn btn-primary shrink-0" type="submit" disabled={busy}>
              Create
            </button>
          </form>

          <form className="flex gap-1.5" data-tour="invite-join" onSubmit={join}>
            <input
              className="field-input"
              placeholder="Invite code or link"
              aria-label="Invite code or link"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button className="btn shrink-0" type="submit" disabled={busy}>
              Join
            </button>
          </form>

          {error && (
            <p role="alert" className="m-0 text-[12px] text-danger-text">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
