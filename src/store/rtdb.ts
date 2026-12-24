import { get, onValue, push, ref, remove, set, update, type Database } from "firebase/database";
import type { BoardState, Card, CardUpdate, Column, Member, MemberRole } from "../types";
import type { BoardStore } from "./types";
import { ActivityText, activityIdsToDrop } from "../lib/activity";
import { AppError, firebaseCode } from "../lib/errors";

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
  role?: MemberRole;
}

interface ActivityNode {
  actorId: string;
  actorName: string;
  text: string;
  time: number;
}

/**
 * One private board in Realtime Database. This store never reads `boards/default`.
 *
 *   boards/{boardId}/columns/{colId}
 *   boards/{boardId}/cards/{cardId}
 *   boards/{boardId}/members/{uid}: { role, name, createdAt }
 *   boards/{boardId}/activity/{eventId}
 */
export class RtdbStore implements BoardStore {
  private readonly path: string;
  private cardsLoaded = false;
  private cardColumns = new Map<string, string>();
  private memberRoles = new Map<string, MemberRole | undefined>();

  constructor(
    private db: Database,
    boardId: string,
    private actor: { id: string; name: string },
    private onAccessLost?: () => void,
  ) {
    this.path = `boards/${boardId}`;
  }

  subscribe(listener: (state: BoardState) => void): () => void {
    return onValue(
      ref(this.db, this.path),
      (snap) => {
        const value = (snap.val() ?? {}) as {
          title?: string;
          inviteCode?: string;
          ownerId?: string;
          columns?: Record<string, ColumnNode>;
          cards?: Record<string, CardNode>;
          members?: Record<string, MemberNode>;
          activity?: Record<string, ActivityNode>;
        };

        const columns: Column[] = Object.entries(value.columns ?? {}).map(([id, column]) => ({
          id,
          ...column,
        }));
        const cards: Card[] = Object.entries(value.cards ?? {}).map(([id, card]) => ({
          id,
          ...card,
        }));
        const members: Member[] = Object.entries(value.members ?? {}).map(([id, member]) => {
          const next: Member = { id, name: member.name, createdAt: member.createdAt };
          if (member.role === "owner" || member.role === "member") next.role = member.role;
          return next;
        });
        const activity = Object.entries(value.activity ?? {}).flatMap(([id, event]) => {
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
        this.memberRoles = new Map(members.map((member) => [member.id, member.role]));

        listener({
          columns,
          cards,
          members,
          activity,
          loaded: true,
          title: typeof value.title === "string" ? value.title : undefined,
          inviteCode: typeof value.inviteCode === "string" ? value.inviteCode : undefined,
          ownerId: typeof value.ownerId === "string" ? value.ownerId : undefined,
        });
      },
      (error) => {
        const code = firebaseCode(error);
        if (code === "PERMISSION_DENIED" || code.includes("permission")) this.onAccessLost?.();
      },
    );
  }

  private async appendActivity(text: string): Promise<void> {
    const event = {
      actorId: this.actor.id,
      actorName: (this.actor.name || "Teammate").slice(0, 60),
      text: text.slice(0, 200),
      time: Date.now(),
    };
    await set(push(ref(this.db, `${this.path}/activity`)), event);
    const snap = await get(ref(this.db, `${this.path}/activity`));
    const entries = Object.entries((snap.val() ?? {}) as Record<string, { time?: number }>).map(
      ([id, value]) => ({ id, time: typeof value?.time === "number" ? value.time : 0 }),
    );
    const drop = activityIdsToDrop(entries);
    await Promise.all(drop.map((id) => remove(ref(this.db, `${this.path}/activity/${id}`))));
  }

  async addCard(columnId: string, title: string): Promise<void> {
    const node: CardNode = { title, columnId, order: Date.now(), createdAt: Date.now() };
    await set(push(ref(this.db, `${this.path}/cards`)), node);
    await this.appendActivity(ActivityText.addedCard);
  }

  async updateCard(cardId: string, updates: CardUpdate): Promise<void> {
    const payload: Record<string, string | null> = {};
    for (const [key, val] of Object.entries(updates)) {
      if (val !== undefined) payload[key] = val;
    }
    if (Object.keys(payload).length === 0) return;
    await update(ref(this.db, `${this.path}/cards/${cardId}`), payload);
    await this.appendActivity(ActivityText.editedCard);
  }

  async deleteCard(cardId: string): Promise<void> {
    await remove(ref(this.db, `${this.path}/cards/${cardId}`));
    await this.appendActivity(ActivityText.deletedCard);
  }

  async moveCard(cardId: string, columnId: string, order: number): Promise<void> {
    let previous: string | null;
    if (this.cardsLoaded) {
      previous = this.cardColumns.get(cardId) ?? null;
    } else {
      const snap = await get(ref(this.db, `${this.path}/cards/${cardId}/columnId`));
      previous = typeof snap.val() === "string" ? snap.val() : null;
    }
    await update(ref(this.db, `${this.path}/cards/${cardId}`), { columnId, order });
    if (previous && previous !== columnId) {
      await this.appendActivity(ActivityText.movedCard);
    }
  }

  async rebalanceColumn(entries: { cardId: string; order: number }[]): Promise<void> {
    const updates: Record<string, number> = {};
    for (const { cardId, order } of entries) {
      updates[`${this.path}/cards/${cardId}/order`] = order;
    }
    await update(ref(this.db), updates);
  }

  async addColumn(title: string, order: number): Promise<void> {
    const node: ColumnNode = { title, order };
    await set(push(ref(this.db, `${this.path}/columns`)), node);
    await this.appendActivity(ActivityText.addedColumn);
  }

  async moveColumn(columnId: string, order: number): Promise<void> {
    await update(ref(this.db, `${this.path}/columns/${columnId}`), { order });
  }

  async rebalanceColumns(entries: { columnId: string; order: number }[]): Promise<void> {
    const updates: Record<string, number> = {};
    for (const { columnId, order } of entries) {
      updates[`${this.path}/columns/${columnId}/order`] = order;
    }
    await update(ref(this.db), updates);
  }

  async deleteColumn(columnId: string): Promise<void> {
    await remove(ref(this.db, `${this.path}/columns/${columnId}`));
    await this.appendActivity(ActivityText.deletedColumn);
  }

  async addMember(name: string): Promise<void> {
    const node: MemberNode = { name, createdAt: Date.now(), role: "member" };
    await set(push(ref(this.db, `${this.path}/members`)), node);
  }

  async deleteMember(memberId: string): Promise<void> {
    let role = this.memberRoles.get(memberId);
    if (!this.cardsLoaded || !this.memberRoles.has(memberId)) {
      const snap = await get(ref(this.db, `${this.path}/members/${memberId}/role`));
      role = snap.val() === "owner" || snap.val() === "member" ? snap.val() : undefined;
    }
    if (role === "owner") throw new AppError("The owner stays on the board.");
    if (this.path === "boards/general" || memberId.startsWith("demo-")) {
      throw new AppError("People stay on the general board.");
    }

    const cardsSnap = await get(ref(this.db, `${this.path}/cards`));
    const cards = (cardsSnap.val() ?? {}) as Record<string, CardNode>;
    const clears: Record<string, null> = {};
    for (const [cardId, card] of Object.entries(cards)) {
      if (card?.assigneeId === memberId) clears[`${this.path}/cards/${cardId}/assigneeId`] = null;
    }
    if (Object.keys(clears).length > 0) await update(ref(this.db), clears);
    await remove(ref(this.db, `${this.path}/members/${memberId}`));
  }
}
