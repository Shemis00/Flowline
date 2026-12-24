import { useState } from "react";
import type { Member } from "../types";
import { inviteLink } from "../lib/invite";
import { userFacingError } from "../lib/errors";
import { Avatar } from "./ui/Avatar";
import { Modal } from "./ui/Modal";

interface Props {
  members: Member[];
  currentUid: string;
  inviteCode?: string;
  /** The shared board stays open. Nobody owns it, and sample teammates stay on it. */
  shared?: boolean;
  onRemove: (memberId: string) => Promise<void>;
  onLeave: () => Promise<void>;
  onDeleteBoard: () => Promise<void>;
  onClose: () => void;
}

export function PeopleDialog({
  members,
  currentUid,
  inviteCode,
  shared = false,
  onRemove,
  onLeave,
  onDeleteBoard,
  onClose,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const me = members.find((member) => member.id === currentUid);
  const isOwner = me?.role === "owner";
  const link = inviteCode ? inviteLink(inviteCode, window.location.origin, window.location.pathname) : "";

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(userFacingError(caught));
    } finally {
      setBusyId(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Copy didn’t work. Select the link and copy it.");
    }
  };

  return (
    <Modal label="People" onClose={onClose} dataTour="people-dialog">
      {shared && (
        <p className="m-0 text-[13px] text-dim">
          Everyone signed in can join this board. The sample teammates are placeholders.
        </p>
      )}

      {isOwner && inviteCode && !shared && (
        <div className="flex flex-col gap-1.5" data-tour="invite-link">
          <span className="field-label">Invite link</span>
          <div className="flex gap-2">
            <input className="field-input" readOnly value={link} aria-label="Invite link" onFocus={(event) => event.target.select()} />
            <button className="btn shrink-0" type="button" onClick={() => void copy()}>
              {copied ? "Copied" : "Copy invite link"}
            </button>
          </div>
        </div>
      )}

      <ul className="list-none m-0 p-0 flex flex-col gap-2 max-h-[260px] overflow-y-auto">
        {members.map((member) => {
          const ownerRow = member.role === "owner";
          const canRemove = isOwner && !ownerRow;
          return (
            <li
              key={member.id}
              className="flex items-center gap-2.5 bg-surface2 border border-line rounded-[10px] px-2.5 py-2"
            >
              <Avatar member={member} size={28} />
              <span className="flex-1 text-sm truncate">
                {member.name}
                {member.id === currentUid ? " (you)" : ""}
              </span>
              <span className="text-[11px] uppercase tracking-wide text-dim">
                {member.id.startsWith("demo-") ? "Sample" : ownerRow ? "Owner" : "Member"}
              </span>
              {canRemove && (
                <button
                  className="bg-transparent border-none text-dim hover:text-danger-text text-base leading-none cursor-pointer disabled:opacity-50"
                  aria-label={`Remove ${member.name}`}
                  disabled={busyId !== null}
                  onClick={() => void run(member.id, () => onRemove(member.id))}
                >
                  &times;
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="m-0 text-[13px] text-danger-text">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2 mt-1">
        {shared ? null : isOwner ? (
          confirmDelete ? (
            <>
              <button
                className="btn btn-danger"
                type="button"
                disabled={busyId !== null}
                onClick={() => void run("delete", onDeleteBoard)}
              >
                Delete this board for everyone
              </button>
              <button className="btn" type="button" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button className="btn btn-danger" type="button" onClick={() => setConfirmDelete(true)}>
              Delete board
            </button>
          )
        ) : (
          <button
            className="btn"
            type="button"
            disabled={busyId !== null}
            onClick={() => void run("leave", onLeave)}
          >
            Leave board
          </button>
        )}
        <span className="flex-1" />
        <button className="btn" type="button" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
