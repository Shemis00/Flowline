import { initializeApp } from "firebase/app";
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  remove,
  push,
  get,
  runTransaction,
  type Database,
} from "firebase/database";
import type { ActivityEvent, BoardState, Card, CardUpdate, Column, Member } from "../types";
import type { BoardStore } from "./types";
import { DEFAULT_COLUMNS } from "./seed";
import { ORDER_GAP } from "../lib/order";
import { ActivityText, activityIdsToDrop } from "../lib/activity";

const BOARD_PATH = "boards/default";

interface CardNode {
  title: string;
  description?: string;
  dueDate?: string;
  assigneeId?: string;
  columnId: string;
  order: number;
  createdAt: number;
}

interface ColumnNode {
  title: string;
  order: number;
}

interface MemberNode {
  name: string;
  createdAt: number;
}

interface ActivityNode {
  actorId: string;
  actorName: string;
  text: string;
  time: number;
}

/**
 * Firebase Realtime Database backend. Data layout:
 *
 *   boards/default/columns/{colId}: { title, order }
 *   boards/default/cards/{cardId}:  { title, description?, dueDate?, assigneeId?, columnId, order, createdAt }
 *   boards/default/members/{memberId}: { name, createdAt }
 *   boards/default/activity/{eventId}: { actorId, actorName, text, time }
 *
 * `onValue` gives realtime sync with latency compensation (local writes are
 * reflected immediately, then confirmed by the server).
 */
export class RtdbStore implements BoardStore {
  private db: Database;
  private cardsLoaded = false;
  private cardColumns = new Map<string, string>();

  constructor(config: Record<string, string>) {
    const app = initializeApp(config);
    this.db = getDatabase(app);
  }

  subscribe(listener: (state: BoardState) => void): () => void {
    let seeded = false;
    return onValue(ref(this.db, BOARD_PATH), (snap) => {
      const value = (snap.val() ?? {}) as {
        columns?: Record<string, ColumnNode>;
        cards?: Record<string, CardNode>;
        members?: Record<string, MemberNode>;
        activity?: Record<string, ActivityNode>;
      };

      if (!value.columns && !seeded) {
        seeded = true;
        void this.seedColumns();
      }

      const columns: Column[] = Object.entries(value.columns ?? {}).map(([id, col]) => ({
        id,
        ...col,
      }));
      const cards: Card[] = Object.entries(value.cards ?? {}).map(([id, card]) => ({
        id,
        ...card,
      }));
      const members: Member[] = Object.entries(value.members ?? {}).map(([id, member]) => ({
        id,
        ...member,
      }));
      const activity: ActivityEvent[] = Object.entries(value.activity ?? {}).flatMap(([id, event]) => {
        if (!event || typeof event.text !== "string" || typeof event.time !== "number") return [];
        return [
          {
            id,
            actorId: event.actorId,
            actorName: event.actorName,
            text: event.text,
            time: event.time,
          },
        ];
      });

      this.cardsLoaded = true;
      this.cardColumns = new Map(cards.map((card) => [card.id, card.columnId]));
      listener({ columns, cards, members, activity, loaded: true });
    });
  }

  /** Transaction so two clients racing on an empty board seed exactly once. */
  private async seedColumns(): Promise<void> {
    const columns: Record<string, ColumnNode> = {};
    DEFAULT_COLUMNS.forEach((title, i) => {
      columns[`col-${i}`] = { title, order: (i + 1) * ORDER_GAP };
    });
    await runTransaction(ref(this.db, `${BOARD_PATH}/columns`), (current) =>
      current === null ? columns : undefined,
    );
  }

  private async appendActivity(text: string): Promise<void> {
    const event = {
      actorId: "local",
      actorName: "You",
      text: text.slice(0, 200),
      time: Date.now(),
    };
    await set(push(ref(this.db, `${BOARD_PATH}/activity`)), event);
    const snap = await get(ref(this.db, `${BOARD_PATH}/activity`));
    const entries = Object.entries((snap.val() ?? {}) as Record<string, { time?: number }>).map(
      ([id, value]) => ({ id, time: typeof value?.time === "number" ? value.time : 0 }),
    );
    const drop = activityIdsToDrop(entries);
    await Promise.all(drop.map((id) => remove(ref(this.db, `${BOARD_PATH}/activity/${id}`))));
  }

  async addCard(columnId: string, title: string): Promise<void> {
    const node: CardNode = { title, columnId, order: Date.now(), createdAt: Date.now() };
    await set(push(ref(this.db, `${BOARD_PATH}/cards`)), node);
    await this.appendActivity(ActivityText.addedCard);
  }

  async updateCard(cardId: string, updates: CardUpdate): Promise<void> {
    // RTDB semantics: `null` deletes the key, `undefined` is not allowed —
    // so drop undefined entries and let nulls clear optional fields.
    const payload: Record<string, string | null> = {};
    for (const [key, val] of Object.entries(updates)) {
      if (val !== undefined) payload[key] = val;
    }
    if (Object.keys(payload).length === 0) return;
    await update(ref(this.db, `${BOARD_PATH}/cards/${cardId}`), payload);
    await this.appendActivity(ActivityText.editedCard);
  }

  async deleteCard(cardId: string): Promise<void> {
    await remove(ref(this.db, `${BOARD_PATH}/cards/${cardId}`));
    await this.appendActivity(ActivityText.deletedCard);
  }

  async moveCard(cardId: string, columnId: string, order: number): Promise<void> {
    let previous: string | null;
    if (this.cardsLoaded) {
      previous = this.cardColumns.get(cardId) ?? null;
    } else {
      const snap = await get(ref(this.db, `${BOARD_PATH}/cards/${cardId}/columnId`));
      previous = typeof snap.val() === "string" ? snap.val() : null;
    }
    await update(ref(this.db, `${BOARD_PATH}/cards/${cardId}`), { columnId, order });
    if (previous && previous !== columnId) {
      await this.appendActivity(ActivityText.movedCard);
    }
  }

  /** Atomic multi-path update: all order keys change in one round trip. */
  async rebalanceColumn(entries: { cardId: string; order: number }[]): Promise<void> {
    const updates: Record<string, number> = {};
    for (const { cardId, order } of entries) {
      updates[`${BOARD_PATH}/cards/${cardId}/order`] = order;
    }
    await update(ref(this.db), updates);
  }

  async addColumn(title: string, order: number): Promise<void> {
    const node: ColumnNode = { title, order };
    await set(push(ref(this.db, `${BOARD_PATH}/columns`)), node);
    await this.appendActivity(ActivityText.addedColumn);
  }

  async moveColumn(columnId: string, order: number): Promise<void> {
    await update(ref(this.db, `${BOARD_PATH}/columns/${columnId}`), { order });
  }

  async rebalanceColumns(entries: { columnId: string; order: number }[]): Promise<void> {
    const updates: Record<string, number> = {};
    for (const { columnId, order } of entries) {
      updates[`${BOARD_PATH}/columns/${columnId}/order`] = order;
    }
    await update(ref(this.db), updates);
  }

  async deleteColumn(columnId: string): Promise<void> {
    await remove(ref(this.db, `${BOARD_PATH}/columns/${columnId}`));
    await this.appendActivity(ActivityText.deletedColumn);
  }

  async addMember(name: string): Promise<void> {
    const node: MemberNode = { name, createdAt: Date.now() };
    await set(push(ref(this.db, `${BOARD_PATH}/members`)), node);
  }

  async deleteMember(memberId: string): Promise<void> {
    await remove(ref(this.db, `${BOARD_PATH}/members/${memberId}`));
  }
}
