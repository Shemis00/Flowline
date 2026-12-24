import { get, ref, runTransaction, set, type Database } from "firebase/database";
import { ActivityText } from "../lib/activity";
import { AppError } from "../lib/errors";
import { ORDER_GAP } from "../lib/order";
import { DEFAULT_COLUMNS } from "./seed";

export const GENERAL_BOARD_ID = "general";
export const GENERAL_BOARD_TITLE = "General";

export const DEMO_MEMBERS = [
  { id: "demo-maya", name: "Maya Chen" },
  { id: "demo-luis", name: "Luis Ortega" },
  { id: "demo-priya", name: "Priya Shah" },
  { id: "demo-jonah", name: "Jonah Blake" },
  { id: "demo-samira", name: "Samira Hassan" },
] as const;

export interface SeedCard {
  id: string;
  title: string;
  description: string;
  columnId: string;
  order: number;
  assigneeId?: string;
  dueDate?: string;
  createdAt: number;
}

export interface SeedActivity {
  id: string;
  actorId: string;
  actorName: string;
  text: string;
  time: number;
}

function shiftISO(days: number, from = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Sample work for the shared board. Dates are relative so the dashboard stays current. */
export function generalBoardSeed(now = Date.now(), today = new Date()): {
  columns: { id: string; title: string; order: number }[];
  cards: SeedCard[];
  activity: SeedActivity[];
} {
  const columns = DEFAULT_COLUMNS.map((title, index) => ({
    id: `col-${index}`,
    title,
    order: (index + 1) * ORDER_GAP,
  }));

  const cards: SeedCard[] = [
    {
      id: "card-checklist",
      title: "Draft the launch checklist",
      description: "List the steps for Friday's release and who owns each one.",
      columnId: "col-0",
      order: ORDER_GAP,
      assigneeId: "demo-maya",
      dueDate: shiftISO(3, today),
      createdAt: now - 86_400_000 * 4,
    },
    {
      id: "card-quotes",
      title: "Collect customer quotes",
      description: "Ask three teams what they want on the shared board.",
      columnId: "col-0",
      order: ORDER_GAP * 2,
      assigneeId: "demo-luis",
      dueDate: shiftISO(5, today),
      createdAt: now - 86_400_000 * 3,
    },
    {
      id: "card-empty",
      title: "Sketch the empty states",
      description: "Dashboard, list, and assignee views when a column has no cards.",
      columnId: "col-0",
      order: ORDER_GAP * 3,
      assigneeId: "demo-priya",
      createdAt: now - 86_400_000 * 2,
    },
    {
      id: "card-room",
      title: "Book the review room",
      description: "Thursday afternoon, with a screen everyone can see.",
      columnId: "col-0",
      order: ORDER_GAP * 4,
      dueDate: shiftISO(2, today),
      createdAt: now - 86_400_000,
    },
    {
      id: "card-invite",
      title: "Wire the invite email",
      description: "The message should include the board name and the invite link.",
      columnId: "col-1",
      order: ORDER_GAP,
      assigneeId: "demo-jonah",
      dueDate: shiftISO(0, today),
      createdAt: now - 86_400_000 * 5,
    },
    {
      id: "card-switcher",
      title: "Fix the board switcher",
      description: "The last open board should come back after a refresh.",
      columnId: "col-1",
      order: ORDER_GAP * 2,
      assigneeId: "demo-maya",
      dueDate: shiftISO(1, today),
      createdAt: now - 86_400_000 * 2,
    },
    {
      id: "card-notes",
      title: "Write the release notes",
      description: "Short notes for the shared board, the invite link, and sign-in.",
      columnId: "col-1",
      order: ORDER_GAP * 3,
      assigneeId: "demo-samira",
      dueDate: shiftISO(-2, today),
      createdAt: now - 86_400_000 * 6,
    },
    {
      id: "card-drag",
      title: "Pair on the drag bug",
      description: "A card dropped on the column edge should land at the end.",
      columnId: "col-1",
      order: ORDER_GAP * 4,
      assigneeId: "demo-luis",
      dueDate: shiftISO(4, today),
      createdAt: now - 86_400_000 * 3,
    },
    {
      id: "card-setup",
      title: "Set up the shared board",
      description: "Columns, sample cards, and the first teammates.",
      columnId: "col-2",
      order: ORDER_GAP,
      assigneeId: "demo-priya",
      createdAt: now - 86_400_000 * 8,
    },
    {
      id: "card-columns",
      title: "Add the first columns",
      description: "To Do, In Progress, and Done.",
      columnId: "col-2",
      order: ORDER_GAP * 2,
      assigneeId: "demo-jonah",
      createdAt: now - 86_400_000 * 7,
    },
    {
      id: "card-palette",
      title: "Choose the color palette",
      description: "Keep overdue dates readable in both themes.",
      columnId: "col-2",
      order: ORDER_GAP * 3,
      assigneeId: "demo-samira",
      createdAt: now - 86_400_000 * 6,
    },
  ];

  const activity: SeedActivity[] = [
    { id: "act-1", actorId: "demo-priya", actorName: "Priya Shah", text: ActivityText.createdBoard, time: now - 86_400_000 * 8 },
    { id: "act-2", actorId: "demo-jonah", actorName: "Jonah Blake", text: ActivityText.addedColumn, time: now - 86_400_000 * 7 },
    { id: "act-3", actorId: "demo-maya", actorName: "Maya Chen", text: ActivityText.addedCard, time: now - 86_400_000 * 4 },
    { id: "act-4", actorId: "demo-luis", actorName: "Luis Ortega", text: ActivityText.addedCard, time: now - 86_400_000 * 3 },
    { id: "act-5", actorId: "demo-samira", actorName: "Samira Hassan", text: ActivityText.editedCard, time: now - 86_400_000 * 2 },
    { id: "act-6", actorId: "demo-jonah", actorName: "Jonah Blake", text: ActivityText.movedCard, time: now - 86_400_000 },
    { id: "act-7", actorId: "demo-maya", actorName: "Maya Chen", text: ActivityText.addedCard, time: now - 3_600_000 * 5 },
    { id: "act-8", actorId: "demo-luis", actorName: "Luis Ortega", text: ActivityText.editedCard, time: now - 3_600_000 },
  ];

  return { columns, cards, activity };
}

async function writeIfMissing(db: Database, path: string, value: unknown) {
  const snap = await get(ref(db, path));
  if (snap.exists()) return;
  try {
    await set(ref(db, path), value);
  } catch (error) {
    const again = await get(ref(db, path));
    if (!again.exists()) throw error;
  }
}

async function waitForTitle(db: Database) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const snap = await get(ref(db, `boards/${GENERAL_BOARD_ID}/title`));
    if (typeof snap.val() === "string" && snap.val()) return snap.val() as string;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new AppError("The general board isn’t ready yet. Try again.");
}

/**
 * Claim the shared board once, fill it if the seed never finished, then add this account.
 * Any signed-in user can do this. The board has no personal owner.
 */
export async function ensureGeneralBoard(
  db: Database,
  profile: { uid: string; name: string },
): Promise<void> {
  const indexSnap = await get(ref(db, `userBoards/${profile.uid}/${GENERAL_BOARD_ID}`));
  const memberSnap = await get(ref(db, `boards/${GENERAL_BOARD_ID}/members/${profile.uid}`));
  if (indexSnap.exists() && memberSnap.exists()) return;

  await runTransaction(ref(db, `boards/${GENERAL_BOARD_ID}/ownerId`), (current) => {
    if (current !== null) return;
    return "general";
  });

  const now = Date.now();
  await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/title`, GENERAL_BOARD_TITLE);
  await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/createdAt`, now);

  for (const member of DEMO_MEMBERS) {
    await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/members/${member.id}`, {
      role: "member",
      name: member.name,
      createdAt: now,
    });
  }

  if (!memberSnap.exists()) {
    const selfRef = ref(db, `boards/${GENERAL_BOARD_ID}/members/${profile.uid}`);
    try {
      await set(selfRef, { role: "member", name: profile.name, createdAt: now });
    } catch (error) {
      const again = await get(selfRef);
      if (!again.exists()) throw error;
    }
  }

  const seed = generalBoardSeed(now);
  const columnsSnap = await get(ref(db, `boards/${GENERAL_BOARD_ID}/columns`));
  const cardsSnap = await get(ref(db, `boards/${GENERAL_BOARD_ID}/cards`));
  const activitySnap = await get(ref(db, `boards/${GENERAL_BOARD_ID}/activity`));
  if (!columnsSnap.exists()) {
    for (const column of seed.columns) {
      await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/columns/${column.id}`, {
        title: column.title,
        order: column.order,
      });
    }
  }
  if (!cardsSnap.exists()) {
    for (const card of seed.cards) {
      const { id, ...node } = card;
      await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/cards/${id}`, node);
    }
  }
  if (!activitySnap.exists()) {
    for (const event of seed.activity) {
      const { id, ...node } = event;
      await writeIfMissing(db, `boards/${GENERAL_BOARD_ID}/activity/${id}`, node);
    }
  }

  const title = await waitForTitle(db);
  await set(ref(db, `userBoards/${profile.uid}/${GENERAL_BOARD_ID}`), {
    title,
    role: "member",
  });
}
