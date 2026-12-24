import type { ActivityEvent, BoardState, Card, CardUpdate, Column, Member } from "../types";
import type { BoardStore } from "./types";
import { DEFAULT_COLUMNS } from "./seed";
import { ORDER_GAP } from "../lib/order";
import { ActivityText, appendActivity } from "../lib/activity";

const STORAGE_KEY = "kanban-board-v1";

interface PersistedData {
  columns: Column[];
  cards: Card[];
  members: Member[];
  activity: ActivityEvent[];
}

function load(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      return {
        columns: parsed.columns ?? [],
        cards: parsed.cards ?? [],
        members: parsed.members ?? [],
        activity: sanitizeActivity(parsed.activity),
      };
    }
  } catch {
    // Corrupt data: fall through to a fresh board.
  }
  return {
    columns: DEFAULT_COLUMNS.map((title, i) => ({
      id: `col-${i}`,
      title,
      order: (i + 1) * ORDER_GAP,
    })),
    cards: [],
    members: [],
    activity: [],
  };
}

function sanitizeActivity(value: unknown): ActivityEvent[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is ActivityEvent => {
    if (!item || typeof item !== "object") return false;
    const event = item as Partial<ActivityEvent>;
    return (
      typeof event.id === "string" &&
      typeof event.actorId === "string" &&
      typeof event.actorName === "string" &&
      typeof event.text === "string" &&
      typeof event.time === "number"
    );
  });
}

/**
 * Zero-setup fallback used when no Firebase config is present.
 * Syncs across tabs via the `storage` event.
 */
export class LocalStore implements BoardStore {
  private data: PersistedData = load();
  private listeners = new Set<(state: BoardState) => void>();

  constructor() {
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        this.data = load();
        this.emit();
      }
    });
  }

  private persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    this.emit();
  }

  private snapshot(): BoardState {
    return {
      columns: [...this.data.columns],
      cards: [...this.data.cards],
      members: [...this.data.members],
      activity: [...this.data.activity],
      loaded: true,
    };
  }

  private emit() {
    const state = this.snapshot();
    this.listeners.forEach((l) => l(state));
  }

  subscribe(listener: (state: BoardState) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  private log(text: string) {
    this.data.activity = appendActivity(this.data.activity, {
      id: crypto.randomUUID(),
      actorId: "local",
      actorName: "You",
      text,
      time: Date.now(),
    });
  }

  async addCard(columnId: string, title: string): Promise<void> {
    this.data.cards.push({
      id: crypto.randomUUID(),
      title,
      columnId,
      order: Date.now(),
      createdAt: Date.now(),
    });
    this.log(ActivityText.addedCard);
    this.persist();
  }

  async updateCard(cardId: string, updates: CardUpdate): Promise<void> {
    const card = this.data.cards.find((c) => c.id === cardId);
    if (!card) return;
    let changed = updates.title !== undefined;
    if (updates.title !== undefined) card.title = updates.title;
    for (const key of ["description", "dueDate", "assigneeId"] as const) {
      const val = updates[key];
      if (val === undefined) continue;
      changed = true;
      if (val === null) delete card[key];
      else card[key] = val;
    }
    if (!changed) return;
    this.log(ActivityText.editedCard);
    this.persist();
  }

  async deleteCard(cardId: string): Promise<void> {
    const existed = this.data.cards.some((card) => card.id === cardId);
    this.data.cards = this.data.cards.filter((c) => c.id !== cardId);
    if (existed) this.log(ActivityText.deletedCard);
    this.persist();
  }

  async moveCard(cardId: string, columnId: string, order: number): Promise<void> {
    const card = this.data.cards.find((c) => c.id === cardId);
    if (card) {
      const previous = card.columnId;
      card.columnId = columnId;
      card.order = order;
      if (previous !== columnId) this.log(ActivityText.movedCard);
      this.persist();
    }
  }

  async rebalanceColumn(entries: { cardId: string; order: number }[]): Promise<void> {
    for (const { cardId, order } of entries) {
      const card = this.data.cards.find((c) => c.id === cardId);
      if (card) card.order = order;
    }
    this.persist();
  }

  async addColumn(title: string, order: number): Promise<void> {
    this.data.columns.push({ id: crypto.randomUUID(), title, order });
    this.log(ActivityText.addedColumn);
    this.persist();
  }

  async moveColumn(columnId: string, order: number): Promise<void> {
    const column = this.data.columns.find((c) => c.id === columnId);
    if (column) {
      column.order = order;
      this.persist();
    }
  }

  async rebalanceColumns(entries: { columnId: string; order: number }[]): Promise<void> {
    for (const { columnId, order } of entries) {
      const column = this.data.columns.find((c) => c.id === columnId);
      if (column) column.order = order;
    }
    this.persist();
  }

  async deleteColumn(columnId: string): Promise<void> {
    const existed = this.data.columns.some((column) => column.id === columnId);
    this.data.columns = this.data.columns.filter((c) => c.id !== columnId);
    if (existed) this.log(ActivityText.deletedColumn);
    this.persist();
  }

  async addMember(name: string): Promise<void> {
    this.data.members.push({ id: crypto.randomUUID(), name, createdAt: Date.now() });
    this.persist();
  }

  async deleteMember(memberId: string): Promise<void> {
    this.data.members = this.data.members.filter((m) => m.id !== memberId);
    for (const card of this.data.cards) {
      if (card.assigneeId === memberId) delete card.assigneeId;
    }
    this.persist();
  }
}
