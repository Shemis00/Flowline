import { useMemo, useState } from "react";
import type { BoardStore } from "../store";
import type { MemberRole } from "../types";
import { useBoard } from "../hooks/useBoard";
import { byId, boardOrderedCards, sortColumns, sortMembers } from "../lib/board";
import { AppHeader } from "./AppHeader";
import { Sidebar, VIEWS, type View } from "./Sidebar";
import { Footer } from "./Footer";
import { Walkthrough } from "./Walkthrough";
import { KanbanView } from "./kanban/KanbanView";
import { ListView } from "./views/ListView";
import { AssigneeView } from "./views/AssigneeView";
import { DashboardView } from "./views/DashboardView";
import { CardModal } from "./CardModal";
import { MembersDialog } from "./MembersDialog";
import { PeopleDialog } from "./PeopleDialog";
import { GENERAL_BOARD_ID } from "../store/generalBoard";
import { BoardSwitcher, type BoardSummary } from "./BoardSwitcher";
import { BoardSkeleton } from "./ui/BoardSkeleton";

const VIEW_STORAGE_KEY = "kanban-view";
const TOUR_SEEN_KEY = "kanban-tour-seen";

export interface BoardAccount {
  uid: string;
  name: string;
  boards: BoardSummary[];
  currentBoardId: string;
  onSignOut: () => void;
  onSelectBoard: (boardId: string) => void;
  onCreateBoard: (title: string) => Promise<void>;
  onJoinBoard: (code: string) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onLeaveBoard: () => Promise<void>;
  onDeleteBoard: () => Promise<void>;
}

/**
 * App shell: subscribes to the store, derives shared lookups, and hosts the
 * header, the active view, and the dialogs. All drag & drop lives in KanbanView.
 */
export function Board({
  store,
  badge,
  account,
  notice,
  onDismissNotice,
}: {
  store: BoardStore;
  badge?: string;
  account?: BoardAccount;
  notice?: string | null;
  onDismissNotice?: () => void;
}) {
  const { state, beginDrag, endDrag } = useBoard(store);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);
  const [tourSwitcherOpen, setTourSwitcherOpen] = useState(false);
  const [tourPeopleOpen, setTourPeopleOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(
    () => localStorage.getItem(TOUR_SEEN_KEY) !== "true",
  );
  const peopleOpen = membersOpen || tourPeopleOpen;

  const closeTour = () => {
    localStorage.setItem(TOUR_SEEN_KEY, "true");
    setTourOpen(false);
  };
  const [view, setView] = useState<View>(() => {
    const saved = localStorage.getItem(VIEW_STORAGE_KEY);
    return VIEWS.some((v) => v.id === saved) ? (saved as View) : "dashboard";
  });

  const switchView = (next: View) => {
    setView(next);
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  };

  const columns = useMemo(() => sortColumns(state.columns), [state.columns]);
  const members = useMemo(() => sortMembers(state.members), [state.members]);
  const cardsById = useMemo(() => byId(state.cards), [state.cards]);
  const membersById = useMemo(() => byId(state.members), [state.members]);
  const orderedCards = useMemo(
    () => boardOrderedCards(state.cards, columns),
    [state.cards, columns],
  );

  const currentTitle =
    state.title ||
    account?.boards.find((board) => board.id === account.currentBoardId)?.title ||
    "Board";
  const role: MemberRole | undefined =
    members.find((member) => member.id === account?.uid)?.role ??
    account?.boards.find((board) => board.id === account.currentBoardId)?.role;

  const selectedCard = openCardId ? cardsById.get(openCardId) : undefined;

  const renderView = () => {
    if (!state.loaded) {
      return <BoardSkeleton view={view} />;
    }
    switch (view) {
      case "dashboard":
        return (
          <DashboardView
            cards={orderedCards}
            columns={columns}
            members={members}
            activity={state.activity}
            onOpenCard={setOpenCardId}
          />
        );
      case "list":
        return (
          <ListView
            cards={orderedCards}
            columns={columns}
            membersById={membersById}
            onOpenCard={setOpenCardId}
          />
        );
      case "assignee":
        return (
          <AssigneeView
            cards={orderedCards}
            columns={columns}
            members={members}
            onOpenCard={setOpenCardId}
          />
        );
      case "kanban":
        return (
          <KanbanView
            store={store}
            columns={columns}
            cards={state.cards}
            cardsById={cardsById}
            membersById={membersById}
            beginDrag={beginDrag}
            endDrag={endDrag}
            onOpenCard={setOpenCardId}
          />
        );
    }
  };

  return (
    <div className="flex flex-col h-full">
      <AppHeader
        badge={badge}
        userName={account?.name}
        peopleCount={state.members.length}
        peopleLabel={account ? "People" : "Members"}
        onOpenPeople={() => setMembersOpen(true)}
        onOpenHelp={() => {
          setMembersOpen(false);
          setTourOpen(true);
        }}
        onSignOut={account?.onSignOut}
        switcher={
          account ? (
            <BoardSwitcher
              boards={account.boards.map((board) =>
                board.id === account.currentBoardId ? { ...board, title: currentTitle, role: role ?? board.role } : board,
              )}
              currentId={account.currentBoardId}
              currentTitle={currentTitle}
              onSelect={account.onSelectBoard}
              onCreate={account.onCreateBoard}
              onJoin={account.onJoinBoard}
              keepOpen={tourSwitcherOpen}
            />
          ) : undefined
        }
      />

      {notice && (
        <div className="flex items-center gap-3 px-3 sm:px-5 py-2 bg-danger/10 text-danger-text text-[13px] border-b border-line">
          <span className="flex-1">{notice}</span>
          {onDismissNotice && (
            <button className="btn" type="button" onClick={onDismissNotice}>
              Dismiss
            </button>
          )}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <Sidebar view={view} onViewChange={switchView} />
        <main className="flex-1 min-w-0 min-h-0">{renderView()}</main>
      </div>

      <Footer />

      <Walkthrough
        open={tourOpen}
        onClose={closeTour}
        onViewChange={switchView}
        signedIn={Boolean(account)}
        onSwitcherOpen={setTourSwitcherOpen}
        onPeopleOpen={setTourPeopleOpen}
      />

      {selectedCard && (
        <CardModal
          card={selectedCard}
          members={members}
          onSave={(updates) => void store.updateCard(selectedCard.id, updates)}
          onDelete={() => void store.deleteCard(selectedCard.id)}
          onClose={() => setOpenCardId(null)}
        />
      )}

      {peopleOpen && !account && (
        <MembersDialog
          members={members}
          onAdd={(name) => void store.addMember(name)}
          onRemove={(memberId) => void store.deleteMember(memberId)}
          onClose={() => setMembersOpen(false)}
        />
      )}

      {peopleOpen && account && (
        <PeopleDialog
          members={members}
          currentUid={account.uid}
          inviteCode={state.inviteCode}
          shared={account.currentBoardId === GENERAL_BOARD_ID}
          onRemove={account.onRemoveMember}
          onLeave={async () => {
            await account.onLeaveBoard();
            setMembersOpen(false);
          }}
          onDeleteBoard={async () => {
            await account.onDeleteBoard();
            setMembersOpen(false);
          }}
          onClose={() => {
            if (!tourPeopleOpen) setMembersOpen(false);
          }}
        />
      )}
    </div>
  );
}
