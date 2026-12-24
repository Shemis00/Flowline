import { useEffect, useMemo, useRef, useState } from "react";
import { getAuth, onAuthStateChanged, signOut, type User } from "firebase/auth";
import { getDatabase, onValue, ref, remove, type Database } from "firebase/database";
import type { FirebaseConfig } from "../store";
import { RtdbStore } from "../store/rtdb";
import {
  bootstrapAccount,
  createBoard,
  deleteOwnedBoard,
  joinBoard,
  lastBoardKey,
  pickBoardId,
  resetAccountBootstrap,
  type AccountProfile,
  type BootstrapResult,
} from "../store/directory";
import { getFirebaseApp } from "../lib/firebase";
import { authErrorMessage, userFacingError } from "../lib/errors";
import { captureInviteFromSearch, readPendingInvite, stripInviteFromAddress } from "../lib/invite";
import { clearStagedAccountName } from "../lib/profileName";
import { createEmailAccount, signInWithEmail, signInWithGoogleAccount } from "./firebaseAuth";
import { AuthScreen, SessionSplash } from "../components/AuthScreen";
import { AppHeader } from "../components/AppHeader";
import { Board } from "../components/Board";
import { BoardSwitcher, type BoardSummary } from "../components/BoardSwitcher";

export function FirebaseGate({ config }: { config: FirebaseConfig }) {
  const services = useMemo(() => {
    captureInviteFromSearch(window.location.search);
    const app = getFirebaseApp(config);
    return { auth: getAuth(app), db: getDatabase(app) };
  }, [config]);

  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(
      services.auth,
      (next) => setUser(next),
      (error) => {
        setUser(null);
        setAuthError(authErrorMessage(error));
      },
    );
  }, [services.auth]);

  if (user === undefined) return <SessionSplash label="Checking your session…" />;
  if (!user) {
    return (
      <AuthScreen
        initialError={authError}
        onSignIn={(email, password) => signInWithEmail(services.auth, email, password)}
        onCreateAccount={(name, email, password) => createEmailAccount(services.auth, name, email, password)}
        onGoogle={() => signInWithGoogleAccount(services.auth)}
      />
    );
  }

  return (
    <AccountWorkspace
      db={services.db}
      user={user}
      onSignOut={async () => {
        resetAccountBootstrap(user.uid);
        clearStagedAccountName();
        await signOut(services.auth);
      }}
    />
  );
}

function AccountWorkspace({
  db,
  user,
  onSignOut,
}: {
  db: Database;
  user: User;
  onSignOut: () => Promise<void>;
}) {
  const [boot, setBoot] = useState<BootstrapResult | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [denied, setDenied] = useState<string[]>([]);
  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    let cancelled = false;
    const person = userRef.current;
    bootstrapAccount(db, person, readPendingInvite(), () => {
      stripInviteFromAddress();
    }).then(
      (result) => {
        if (cancelled) return;
        setBoot(result);
        if (result.inviteError) setNotice(result.inviteError);
        if (result.opened) setCurrentId(result.opened.id);
      },
      (error) => {
        if (!cancelled) setBootError(userFacingError(error));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, db, user.uid]);

  useEffect(() => {
    if (!boot) return;
    return onValue(ref(db, `userBoards/${user.uid}`), (snap) => {
      const value = (snap.val() ?? {}) as Record<string, { title?: string; role?: string }>;
      const list = Object.entries(value)
        .map(([id, row]) => ({
          id,
          title: typeof row?.title === "string" && row.title ? row.title : "Board",
          role: row?.role === "owner" ? ("owner" as const) : ("member" as const),
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
      setBoards(list);
    });
  }, [boot, db, user.uid]);

  useEffect(() => {
    if (!boot) return;
    setCurrentId((current) =>
      pickBoardId({
        currentId: current,
        openedId: boot.opened?.id ?? null,
        savedId: localStorage.getItem(lastBoardKey(user.uid)),
        boards,
        skip: denied,
      }),
    );
  }, [boot, boards, denied, user.uid]);

  useEffect(() => {
    if (currentId && !denied.includes(currentId)) {
      localStorage.setItem(lastBoardKey(user.uid), currentId);
    }
  }, [currentId, denied, user.uid]);

  const boardsRef = useRef(boards);
  boardsRef.current = boards;
  const loseRef = useRef<(boardId: string) => void>(() => {});
  loseRef.current = (boardId: string) => {
    setDenied((ids) => (ids.includes(boardId) ? ids : [...ids, boardId]));
    if (localStorage.getItem(lastBoardKey(user.uid)) === boardId) {
      localStorage.removeItem(lastBoardKey(user.uid));
    }
    void remove(ref(db, `userBoards/${user.uid}/${boardId}`)).catch(() => undefined);
    setNotice("You no longer have access to that board.");
    setCurrentId((id) => (id === boardId ? null : id));
  };

  const store = useMemo(() => {
    if (!boot || !currentId || denied.includes(currentId)) return null;
    return new RtdbStore(db, currentId, { id: boot.profile.uid, name: boot.profile.name }, () => {
      loseRef.current(currentId);
    });
  }, [boot, currentId, db, denied]);

  const profile: AccountProfile | null = boot?.profile ?? null;

  const signOutNow = () => {
    void onSignOut();
  };

  const selectBoard = (boardId: string) => {
    setDenied((ids) => ids.filter((id) => id !== boardId));
    setCurrentId(boardId);
    setNotice(null);
  };

  const create = async (title: string) => {
    if (!profile) return;
    const opened = await createBoard(db, profile, title);
    setCurrentId(opened.id);
  };

  const join = async (code: string) => {
    if (!profile) return;
    const opened = await joinBoard(db, profile, code);
    stripInviteFromAddress();
    setCurrentId(opened.id);
    setNotice(null);
  };

  const retryInvite = async () => {
    const code = readPendingInvite();
    if (!code) return;
    try {
      await join(code);
    } catch (error) {
      setNotice(userFacingError(error));
    }
  };

  const forget = (boardId: string) => {
    if (localStorage.getItem(lastBoardKey(user.uid)) === boardId) {
      localStorage.removeItem(lastBoardKey(user.uid));
    }
    const rest = boardsRef.current.filter((board) => board.id !== boardId);
    setBoards(rest);
    setCurrentId((id) => (id === boardId ? (rest[0]?.id ?? null) : id));
  };

  if (bootError || !boot || !profile) {
    return (
      <div className="h-full flex flex-col">
        <AppHeader
          userName={user.displayName || user.email || undefined}
          onSignOut={signOutNow}
        />
        <div className="flex-1 grid place-items-center p-6 text-center">
          <div className="flex flex-col items-center gap-3">
            <p className="m-0 text-sm text-dim">{bootError ?? "Opening your boards…"}</p>
            {bootError && (
              <button className="btn btn-primary" type="button" onClick={() => setAttempt((value) => value + 1)}>
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const visibleBoards = boards.filter((board) => !denied.includes(board.id));
  const switcher = (
    <BoardSwitcher
      boards={visibleBoards}
      currentId={currentId}
      currentTitle={visibleBoards.find((board) => board.id === currentId)?.title ?? "Boards"}
      onSelect={selectBoard}
      onCreate={create}
      onJoin={join}
    />
  );

  if (!store || !currentId) {
    return (
      <div className="flex flex-col h-full">
        <AppHeader userName={profile.name} onSignOut={signOutNow} switcher={switcher} />
        <div className="flex-1 grid place-items-center p-6 text-center">
          <div className="max-w-sm flex flex-col gap-3">
            <p className="m-0 text-sm text-dim">Create a board, or join one with an invite code.</p>
            {notice && <p className="m-0 text-[13px] text-danger-text">{notice}</p>}
            {readPendingInvite() && (
              <button className="btn btn-primary" type="button" onClick={() => void retryInvite()}>
                Try the invite again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Board
      key={currentId}
      store={store}
      account={{
        uid: profile.uid,
        name: profile.name,
        boards: visibleBoards,
        currentBoardId: currentId,
        onSignOut: signOutNow,
        onSelectBoard: selectBoard,
        onCreateBoard: create,
        onJoinBoard: join,
        onRemoveMember: (memberId) => store.deleteMember(memberId),
        onLeaveBoard: async () => {
          await store.deleteMember(profile.uid);
          await remove(ref(db, `userBoards/${profile.uid}/${currentId}`));
          forget(currentId);
        },
        onDeleteBoard: async () => {
          await deleteOwnedBoard(db, profile.uid, currentId);
          forget(currentId);
        },
      }}
      notice={notice}
      onDismissNotice={() => setNotice(null)}
    />
  );
}
