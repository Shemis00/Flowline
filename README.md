# Flowline — Kanban Board with Drag & Drop and Persistent Ordering

A Kanban board built with **React 19 + TypeScript + Vite + Tailwind CSS**, featuring
smooth drag & drop reordering (within and across columns), drop indicators, auto-scroll
near edges, and persistence of card order backed by **Firebase Realtime Database**
(with an automatic localStorage fallback so the app runs with zero setup).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173.

- With all five `VITE_FIREBASE_*` values in `.env.local`, the app asks you to sign in
  with Google or email and a password. Each account gets private boards. The first
  board is named after the account, for example `Ada's Board`. Every signed-in
  account also joins **General**, a shared board filled with sample teammates and
  cards.
- If any of those values is missing, the app stays on **localStorage**. The header
  badge says "This browser", and there are no accounts.

### Firebase configuration

Copy `.env.example` to `.env.local` and fill in the values from your Firebase web app:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_DATABASE_URL=https://<project>-default-rtdb.firebaseio.com
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_APP_ID=...
```

Enable Google and Email/Password in Firebase Authentication. Security rules for
the database live in `database.rules.json`. Deploy them with:

```bash
npx -y firebase-tools@latest deploy --only database
```

### Production build

```bash
npm run build && npm run preview
```

## Features

- **Drag & drop** cards within a column and across columns ([dnd-kit](https://dndkit.com/))
- **Smooth animations** — neighbors slide out of the way; the dragged card floats
  in an overlay with a lift shadow, and settles with a drop animation
- **Drop indicators** — a dashed highlighted placeholder marks the exact drop slot;
  the hovered column lights up
- **Auto-scroll** — dragging near the top/bottom of a column scrolls the card list;
  dragging near the left/right edge of the board scrolls horizontally
- **Persistence of order** — every drop is written immediately; order survives
  reload and syncs live across clients
- **Four views** — switch in the collapsible sidebar (open by default, remembered
  across reloads) between **Dashboard** (the initial view:
  headline stats, tasks per column, workload per member, upcoming deadlines,
  and the latest activity),
  **Kanban** (drag & drop board), **List** (flat table of all tasks in board
  order), and **By assignee** (tasks grouped per team member, plus an Unassigned
  bucket); the chosen view is remembered across reloads, and cards open the same
  editor from any view
- **Rich cards** — title, description, due date (overdue dates highlighted), and
  assignee; click a card to open the editor
- **Activity** — the board keeps the newest 40 events (card and column changes).
  The dashboard shows the latest 8, with the actor name next to each line.
  Reordering a card inside the same column is not logged.
- **Sign-in** — Google, or email and a password. Create account asks for a name.
  The sign-in screen keeps the light/dark toggle. Sign out is in the header.
- **Private boards** — the header switcher lists your boards, creates a new board,
  and joins a board with an invite code or link. The last open board is remembered.
- **General** — every signed-in account joins the shared General board. It starts
  with sample cards and five sample teammates. Nobody owns it, so it cannot be
  deleted, and people stay on it. If no other board is remembered, General opens
  first.
- **People and invites** — signed-in members are the only assignees. The owner
  copies an invite link from People, can remove a member, and can delete the board.
  A member can leave. Removing someone clears them from their cards. On General,
  People lists the sample teammates and does not show an invite link.
- **Team members** — on the local board, manage members from the header
  ("Members" button) and assign them to cards; each member gets a colored initials avatar
- **Add / delete columns** — "+ Add column" at the end of the board; a column can
  be deleted (× in its header) only when it holds no tasks
- Add cards (Enter to submit), delete (× on hover)
- Keyboard drag & drop: focus a card, `Space` to lift, arrows to move, `Space` to drop
- **Guided walkthrough** — a step-by-step tour opens on first visit, switching to
  each view as it explains it; close it anytime and reopen it with the ? button
  in the header. When you are signed in, the tour also covers switching boards,
  joining with an invite, and sharing an invite link.
- **Responsive** — works from phones to large desktops: the header wraps and view
  tabs go full-width on small screens, the list view swaps its table for stacked
  cards on phones, dialogs cap at 90% of the viewport height, and on touch screens
  a long-press lifts a card while a plain swipe scrolls (mouse drags start after
  6px of movement as before)

## Design decisions & trade-offs

### Ordering: fractional keys, not array indexes

Each card stores a numeric `order` key; a column is the set of cards sorted by it.
Dropping a card writes the **midpoint** of its new neighbors' keys — a
**single-node write** per drop, instead of rewriting every card below the drop
position. Fewer writes means fewer conflicts when two clients reorder concurrently,
and less data churn over the wire.

Trade-off: repeated inserts into the same gap converge toward float precision limits.
When two keys get closer than `1e-6`, the column is **rebalanced** — re-spaced with
fresh keys in one atomic multi-path update. This is rare (needs ~50 consecutive
inserts into the same slot) and invisible to the user.

### Store abstraction: Realtime Database + localStorage behind one interface

The UI talks to a tiny `BoardStore` interface with two implementations:

- `RtdbStore` — one private board in Realtime Database, with latency compensation.
  Used after sign-in when all five Firebase env vars are present.
- `LocalStore` — localStorage + the `storage` event for cross-tab sync.
  Used when Firebase is not fully configured, so the project still runs with zero setup.

Trade-off: two code paths to maintain, but the fallback guarantees "a working
version" regardless of credentials, and the interface keeps the UI backend-agnostic
(swapping in Firestore or a REST API later means implementing five methods).

### Optimistic UI with snapshot buffering

Drops render instantly from local state; the database write happens in the
background. While a drag is in progress, incoming remote snapshots are **buffered
and applied after the drop** — otherwise a sync from another client mid-drag would
yank cards out from under the pointer.

### Tailwind CSS for styling

Styling uses Tailwind v4 (via the `@tailwindcss/vite` plugin). Design tokens
(colors, shadows, font) are defined once in an `@theme` block in `src/index.css`;
components use utility classes. A handful of repeated patterns (`.btn`,
`.field-input`, `.field-label`) are composed with `@apply`, and themed scrollbar
styling lives in the base layer since scrollbars have no utility equivalent.

### dnd-kit over HTML5 drag & drop / react-beautiful-dnd

Native HTML5 DnD has poor animation control, no touch support, and inconsistent
ghost images. `react-beautiful-dnd` is deprecated. dnd-kit is actively maintained,
headless (full styling control), accessible (keyboard sensor, screen-reader
announcements), and ships collision detection + auto-scroll.

## Edge cases handled

| Case | Behavior |
| --- | --- |
| Drop outside any column | Card animates back; nothing is persisted |
| Press `Escape` mid-drag | Drag cancels, preview reverts |
| Drop into an empty column | Column body is itself a drop target |
| Drop in the original position | Harmless single write, no visual jump |
| Remote update arrives mid-drag | Buffered, applied after the drop |
| Two tabs/clients reorder concurrently | Fractional keys: writes touch different nodes; ties broken deterministically by `createdAt`, then id |
| Order keys converge (many inserts in one gap) | Automatic column rebalance in one atomic multi-path update |
| Brief disconnect (Firebase mode) | Writes queue in memory and flush on reconnect; UI stays responsive via latency compensation |
| Two clients on an empty board | Seeding runs in a transaction, so default columns are created exactly once |
| Click vs drag | 6px pointer activation distance, so clicking edit/delete never starts a drag |
| Long card titles / whitespace-only input | Wrapped + length-capped (500 chars); empty titles rejected |
| Corrupt localStorage payload | Detected, falls back to a fresh seeded board |
| Column overflow | Card list scrolls; auto-scroll engages while dragging near edges |
| Deleting an assigned member | Assignments on their cards are cleared, never dangling |
| Deleting a non-empty column | Blocked: the button is disabled with a tooltip, and re-checked against the latest snapshot on click |
| Due date in the past | Rejected: the picker's `min` is today and saving validates; existing overdue cards can still be edited without changing their date |
| Duplicate member names | Rejected case-insensitively in the members dialog |
| Click right after a drop | Suppressed, so finishing a drag never opens the card editor |

## Project structure

```
src/
  types.ts                Card / Column / Member / ActivityEvent / BoardState models
  auth/
    FirebaseGate.tsx      Session, board list, invite join, and sign out
    firebaseAuth.ts       Google and email sign-in
  lib/
    order.ts              Fractional ordering math (midpoints, rebalancing)
    board.ts              Pure board helpers (sorting, lookups, grouping)
    date.ts               Date helpers (today, overdue check, formatting)
    activity.ts           Activity phrases, the 40-event cap, and the dashboard slice
    invite.ts             Invite codes and invite links
    errors.ts             Sign-in and board error messages
    firebase.ts           Firebase app from the five env values
    profileName.ts        Account name for a new profile
  store/
    types.ts              BoardStore interface
    rtdb.ts               One private Realtime Database board
    local.ts              localStorage implementation (zero-setup fallback)
    seed.ts               Default columns
    index.ts              Firebase config, or the local board
    directory.ts          Profile, create board, join board, last open board
    generalBoard.ts       Shared General board, sample teammates, and seed cards
    boardPlan.ts          Ordered writes for creating and joining a board
  hooks/useBoard.ts       Store subscription + optimistic drag state
  components/
    Board.tsx             App shell: derives shared data, hosts views + dialogs
    AppHeader.tsx         Title, badge, board switcher, People, sign out
    AuthScreen.tsx        Sign in, create account, and Google
    BoardSwitcher.tsx     Board list, create, and join
    PeopleDialog.tsx      Members, invite link, leave, delete, and General
    ThemeToggle.tsx       Light and dark toggle
    Sidebar.tsx           Collapsible view navigation (icons + labels)
    Footer.tsx            Credit + contact links
    Walkthrough.tsx       Step-by-step feature tour (auto-opens on first visit)
    CardModal.tsx         Card editor dialog (all fields + assignee picker)
    MembersDialog.tsx     Team member management on the local board
    ui/                   Reusable presentational primitives
      Avatar.tsx          Colored initials avatar
      Chips.tsx           Due-date and status pills
      Composer.tsx        Inline "click to add" input (cards & columns)
      EmptyState.tsx      Centered empty-view placeholder
      Modal.tsx           Dialog shell (overlay, Escape handling)
      ViewShell.tsx       Scrollable width-constrained view container
    kanban/               Drag & drop feature
      KanbanView.tsx      DndContext, sensors, drop/order computation
      Column.tsx          Droppable column + sortable card list
      CardItem.tsx        Sortable card + drag placeholder/ghost
    views/                Read-only projections of the same data
      ListView.tsx        Table (desktop) / stacked cards (mobile)
      AssigneeView.tsx    Tasks grouped per team member
      DashboardView.tsx   Stats, per-column/workload bars, deadlines, activity
  index.css               Tailwind theme tokens + scrollbars + shared classes
database.rules.json       Auth-only rules for private boards, General, and invite codes
firebase.json             Database rules plus Google and Email/Password
```

## Known limitations

- Columns can be added and deleted (when empty) but not renamed or reordered;
  the data model supports reordering (`order` field) but no UI was built for it.
- Automated tests cover ordering, the local store, the dashboard, activity,
  sign-in, invites, the General board seed, the walkthrough, and the database
  rules. Run them with `npm test`.
- The old public `boards/default` data is not migrated. Signed-in private boards
  start empty except for the default columns. General is filled with sample cards.
