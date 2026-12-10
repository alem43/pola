import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, type Tx } from "@/db";
import { activity, expenseShares, expenses, groups, members, receiptItemMembers, receiptItems } from "@/db/schema";
import { computeNet, simplifyDebts } from "@/lib/balances";
import { convertMinor, formatMoney, MAX_MINOR, normalizeRate } from "@/lib/money";
import { PASS } from "@/lib/site";
import { computeSplit } from "@/lib/split";
import type { ActivityDTO, DeletedExpenseDTO, ExpenseDTO, GroupState, ItemDTO, MemberDTO, PassDTO } from "@/lib/types";
import { LIMITS, TOKEN_RE, type ExpenseInput } from "@/lib/validation";
import { features } from "./env";
import { ApiError } from "./http";

export type GroupRow = typeof groups.$inferSelect;
type MemberRow = typeof members.$inferSelect;
type ExpenseRow = typeof expenses.$inferSelect;

export async function findGroup(token: string): Promise<GroupRow> {
  if (!TOKEN_RE.test(token)) throw new ApiError(404, "This group doesn't exist. Check the link.");
  const [g] = await db.select().from(groups).where(eq(groups.token, token)).limit(1);
  if (!g) throw new ApiError(404, "This group doesn't exist. Check the link.");
  return g;
}

export function passInfo(g: Pick<GroupRow, "passExpiresAt" | "scansUsed">): PassDTO {
  const active = !!g.passExpiresAt && g.passExpiresAt.getTime() > Date.now();
  return {
    active,
    expiresAt: g.passExpiresAt?.toISOString() ?? null,
    scansLeft: active ? Math.max(0, PASS.scans - g.scansUsed) : 0,
  };
}

const toMember = (m: MemberRow): MemberDTO => ({ id: m.id, name: m.name, sortOrder: m.sortOrder, archived: m.archived });

export async function loadState(g: GroupRow): Promise<GroupState> {
  const live = and(eq(expenses.groupId, g.id), isNull(expenses.deletedAt));
  const [memberRows, expenseRows, shareRows, itemRows] = await Promise.all([
    db.select().from(members).where(eq(members.groupId, g.id)).orderBy(asc(members.sortOrder)),
    db.select().from(expenses).where(live).orderBy(desc(expenses.expenseDate), desc(expenses.createdAt)),
    db.select({
      expenseId: expenseShares.expenseId,
      memberId: expenseShares.memberId,
      shareMinor: expenseShares.shareMinor,
      shareBaseMinor: expenseShares.shareBaseMinor,
      weight: expenseShares.weight,
    }).from(expenseShares).innerJoin(expenses, eq(expenseShares.expenseId, expenses.id)).where(live),
    db.select({
      id: receiptItems.id,
      expenseId: receiptItems.expenseId,
      position: receiptItems.position,
      name: receiptItems.name,
      qty: receiptItems.qty,
      priceMinor: receiptItems.priceMinor,
      memberId: receiptItemMembers.memberId,
    }).from(receiptItems)
      .innerJoin(expenses, eq(receiptItems.expenseId, expenses.id))
      .leftJoin(receiptItemMembers, eq(receiptItemMembers.itemId, receiptItems.id))
      .where(and(live, eq(expenses.splitMode, "items")))
      .orderBy(asc(receiptItems.position)),
  ]);

  const dtos = new Map<string, ExpenseDTO>();
  for (const e of expenseRows) {
    dtos.set(e.id, {
      id: e.id,
      type: e.type,
      title: e.title,
      amountMinor: e.amountMinor,
      currency: e.currency,
      fxRate: e.fxRate,
      amountBaseMinor: e.amountBaseMinor,
      paidBy: e.paidByMemberId,
      splitMode: e.splitMode,
      date: e.expenseDate,
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
      shares: {},
      ...(e.currency !== g.baseCurrency ? { sharesOriginal: {} } : {}),
      ...(e.splitMode === "items" ? { items: [], extrasMinor: e.extrasMinor ?? 0 } : {}),
    });
  }
  for (const s of shareRows) {
    const e = dtos.get(s.expenseId);
    if (!e) continue;
    e.shares[s.memberId] = s.shareBaseMinor;
    if (e.sharesOriginal) e.sharesOriginal[s.memberId] = s.shareMinor;
    if (s.weight !== null) (e.weights ??= {})[s.memberId] = String(Number(s.weight));
  }
  const itemsById = new Map<string, ItemDTO>();
  for (const r of itemRows) {
    let item = itemsById.get(r.id);
    if (!item) {
      item = { name: r.name, qty: r.qty, priceMinor: r.priceMinor, memberIds: [] };
      itemsById.set(r.id, item);
      dtos.get(r.expenseId)?.items?.push(item);
    }
    if (r.memberId) item.memberIds.push(r.memberId);
  }

  const list = [...dtos.values()];
  const memberIds = memberRows.map((m) => m.id);
  const balances = computeNet(memberIds, list.map((e) => ({ paidBy: e.paidBy, amountBaseMinor: e.amountBaseMinor, shares: e.shares })));
  if (Object.values(balances).reduce((a, b) => a + b, 0) !== 0) {
    console.error(`balance invariant broken for group ${g.id}`);
  }

  return {
    group: {
      name: g.name,
      baseCurrency: g.baseCurrency,
      createdAt: g.createdAt.toISOString(),
      pass: passInfo(g),
      features,
    },
    members: memberRows.map(toMember),
    expenses: list,
    balances,
    transfers: simplifyDebts(balances, memberIds),
  };
}

async function resolveActor(tx: Tx | typeof db, groupId: string, actorId: string | null | undefined): Promise<string | null> {
  if (!actorId) return null;
  const [m] = await tx.select({ id: members.id }).from(members).where(and(eq(members.id, actorId), eq(members.groupId, groupId))).limit(1);
  return m?.id ?? null;
}

async function touch(tx: Tx, groupId: string) {
  await tx.update(groups).set({ lastActivityAt: new Date() }).where(eq(groups.id, groupId));
}

export async function createGroup(input: { name: string; baseCurrency: string; members: string[] }) {
  return db.transaction(async (tx) => {
    const token = nanoid(21);
    const [g] = await tx.insert(groups).values({ token, name: input.name, baseCurrency: input.baseCurrency }).returning({ id: groups.id });
    const rows = await tx.insert(members)
      .values(input.members.map((name, i) => ({ groupId: g.id, name, sortOrder: i })))
      .returning({ id: members.id, sortOrder: members.sortOrder });
    const memberIds = rows.sort((a, b) => a.sortOrder - b.sortOrder).map((r) => r.id);
    await tx.insert(activity).values({ groupId: g.id, memberId: memberIds[0], action: "group.create", payload: { name: input.name } });
    return { token, memberIds };
  });
}

/** Replaces the group's secret link. The old link stops working at once. */
export async function resetLink(g: GroupRow, actorId?: string | null): Promise<string> {
  return db.transaction(async (tx) => {
    const token = nanoid(21);
    const actor = await resolveActor(tx, g.id, actorId);
    await tx.update(groups).set({ token, lastActivityAt: new Date() }).where(eq(groups.id, g.id));
    await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: "group.link_reset", payload: {} });
    return token;
  });
}

/** Deletes the group and everything in it (members, expenses, activity cascade). */
export async function deleteGroup(g: GroupRow, confirmName: string): Promise<void> {
  if (confirmName.trim().toLocaleLowerCase() !== g.name.trim().toLocaleLowerCase()) {
    throw new ApiError(400, "Type the group's name exactly to delete it.");
  }
  await db.delete(groups).where(eq(groups.id, g.id));
}

export async function addMember(g: GroupRow, name: string, actorId?: string | null) {
  return db.transaction(async (tx) => {
    const [{ n, maxSort }] = await tx
      .select({ n: count(), maxSort: sql<number>`coalesce(max(${members.sortOrder}), -1)` })
      .from(members).where(eq(members.groupId, g.id));
    if (n >= LIMITS.membersPerGroup) throw new ApiError(409, `A group can have up to ${LIMITS.membersPerGroup} people.`);
    const actor = await resolveActor(tx, g.id, actorId);
    const [m] = await tx.insert(members).values({ groupId: g.id, name, sortOrder: Number(maxSort) + 1 }).returning();
    await tx.insert(activity).values({ groupId: g.id, memberId: actor ?? m.id, action: "member.add", payload: { memberId: m.id, name } });
    await touch(tx, g.id);
    return toMember(m);
  });
}

export async function updateMember(g: GroupRow, memberId: string, change: { name?: string; archived?: boolean }, actorId?: string | null) {
  const state = change.archived ? await loadState(g) : null;
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(members).where(and(eq(members.id, memberId), eq(members.groupId, g.id))).limit(1);
    if (!m) throw new ApiError(404, "That person isn't in this group.");
    const actor = await resolveActor(tx, g.id, actorId);

    if (change.archived === true && !m.archived) {
      const balance = state?.balances[m.id] ?? 0;
      if (balance !== 0) {
        throw new ApiError(409, `${m.name} still has a balance of ${formatMoney(Math.abs(balance), g.baseCurrency)}. Settle up before removing them.`);
      }
      const active = state?.members.filter((x) => !x.archived).length ?? 0;
      if (active <= 1) throw new ApiError(409, "A group needs at least one person.");
    }

    const patch: Partial<MemberRow> = {};
    if (change.name !== undefined && change.name !== m.name) patch.name = change.name;
    if (change.archived !== undefined && change.archived !== m.archived) patch.archived = change.archived;
    if (Object.keys(patch).length === 0) return toMember(m);

    const [updated] = await tx.update(members).set(patch).where(eq(members.id, m.id)).returning();
    if (patch.name !== undefined) {
      await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: "member.rename", payload: { memberId: m.id, from: m.name, to: patch.name } });
    }
    if (patch.archived !== undefined) {
      await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: patch.archived ? "member.archive" : "member.unarchive", payload: { memberId: m.id, name: updated.name } });
    }
    await touch(tx, g.id);
    return toMember(updated);
  });
}

type Change = { field: string; from: unknown; to: unknown };

function diff(before: ExpenseRow, after: Omit<ExpenseRow, "id" | "groupId" | "createdAt" | "updatedAt" | "deletedAt" | "createdByMemberId">, beforeShares: string, afterShares: string): Change[] {
  const out: Change[] = [];
  if (before.title !== after.title) out.push({ field: "title", from: before.title, to: after.title });
  if (before.amountMinor !== after.amountMinor || before.currency !== after.currency) {
    out.push({ field: "amount", from: [before.amountMinor, before.currency], to: [after.amountMinor, after.currency] });
  }
  if (before.paidByMemberId !== after.paidByMemberId) out.push({ field: "paidBy", from: before.paidByMemberId, to: after.paidByMemberId });
  if (before.expenseDate !== after.expenseDate) out.push({ field: "date", from: before.expenseDate, to: after.expenseDate });
  if (before.splitMode !== after.splitMode || beforeShares !== afterShares) out.push({ field: "split", from: before.splitMode, to: after.splitMode });
  return out;
}

const shareKey = (rows: { memberId: string; shareBaseMinor: number }[]) =>
  rows.map((r) => `${r.memberId}:${r.shareBaseMinor}`).sort().join(",");

export async function saveExpense(g: GroupRow, input: ExpenseInput, expenseId?: string): Promise<string> {
  return db.transaction(async (tx) => {
    const memberRows = await tx.select().from(members).where(eq(members.groupId, g.id));
    const actor = await resolveActor(tx, g.id, input.actorId);

    let existing: ExpenseRow | undefined;
    let existingShares: { memberId: string; shareBaseMinor: number }[] = [];
    if (expenseId) {
      [existing] = await tx.select().from(expenses)
        .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, g.id), isNull(expenses.deletedAt)))
        .for("update").limit(1);
      if (!existing) throw new ApiError(404, "That expense no longer exists. Someone may have deleted it.");
      existingShares = await tx.select({ memberId: expenseShares.memberId, shareBaseMinor: expenseShares.shareBaseMinor })
        .from(expenseShares).where(eq(expenseShares.expenseId, existing.id));
    } else {
      const [{ n }] = await tx.select({ n: count() }).from(expenses).where(eq(expenses.groupId, g.id));
      if (n >= LIMITS.expensesPerGroup) throw new ApiError(409, "This group has hit the expense limit. Start a new group for the next trip.");
    }

    // Archived people stay valid only on expenses they were already part of.
    const grandfathered = new Set([...existingShares.map((s) => s.memberId), existing?.paidByMemberId]);
    const order = new Map(memberRows.filter((m) => !m.archived || grandfathered.has(m.id)).map((m) => [m.id, m.sortOrder]));
    if (!order.has(input.paidBy)) throw new ApiError(400, "Pick who paid.");

    let fxRate = "1";
    let amountBaseMinor = input.amountMinor;
    if (input.currency !== g.baseCurrency) {
      const rate = input.fxRate ? normalizeRate(input.fxRate) : null;
      if (!rate) throw new ApiError(400, `Enter the exchange rate from ${input.currency} to ${g.baseCurrency}.`);
      const converted = convertMinor(input.amountMinor, input.currency, g.baseCurrency, rate);
      if (converted === null || converted < 1) throw new ApiError(400, "That amount converts to less than the smallest unit. Check the rate.");
      if (converted > MAX_MINOR) throw new ApiError(400, "That amount is too large.");
      fxRate = rate;
      amountBaseMinor = converted;
    }

    if (input.type === "settlement") {
      const s = input.split;
      if (s.mode !== "exact" || s.amounts.length !== 1 || s.amounts[0].amountMinor !== input.amountMinor) {
        throw new ApiError(400, "A payment goes from one person to one other person.");
      }
      if (s.amounts[0].memberId === input.paidBy) throw new ApiError(400, "Someone can't pay themselves.");
    }

    const result = computeSplit(input.split, { amountMinor: input.amountMinor, amountBaseMinor, order });
    if (!result.ok) throw new ApiError(400, result.error);
    const baseSum = result.shares.reduce((s, r) => s + r.shareBaseMinor, 0);
    const origSum = result.shares.reduce((s, r) => s + r.shareMinor, 0);
    if (baseSum !== amountBaseMinor || origSum !== input.amountMinor) throw new Error("split invariant broken");

    const values = {
      type: input.type,
      title: input.title,
      amountMinor: input.amountMinor,
      currency: input.currency,
      fxRate,
      amountBaseMinor,
      extrasMinor: input.split.mode === "items" ? input.split.extrasMinor : null,
      paidByMemberId: input.paidBy,
      splitMode: input.split.mode,
      expenseDate: input.date,
    };

    let id: string;
    if (existing) {
      id = existing.id;
      await tx.update(expenses).set({ ...values, updatedAt: new Date() }).where(eq(expenses.id, id));
      await tx.delete(expenseShares).where(eq(expenseShares.expenseId, id));
      await tx.delete(receiptItems).where(eq(receiptItems.expenseId, id));
    } else {
      [{ id }] = await tx.insert(expenses).values({ ...values, groupId: g.id, createdByMemberId: actor }).returning({ id: expenses.id });
    }

    await tx.insert(expenseShares).values(result.shares.map((s) => ({
      expenseId: id,
      memberId: s.memberId,
      shareMinor: s.shareMinor,
      shareBaseMinor: s.shareBaseMinor,
      weight: s.weight,
    })));

    if (input.split.mode === "items") {
      const inserted = await tx.insert(receiptItems)
        .values(input.split.items.map((it, position) => ({ expenseId: id, position, name: it.name, qty: it.qty, priceMinor: it.priceMinor })))
        .returning({ id: receiptItems.id, position: receiptItems.position });
      const links = inserted.flatMap((row) => [...new Set(input.split.mode === "items" ? input.split.items[row.position].memberIds : [])].map((memberId) => ({ itemId: row.id, memberId })));
      if (links.length) await tx.insert(receiptItemMembers).values(links);
    }

    const summary = { expenseId: id, title: input.title, amountMinor: input.amountMinor, currency: input.currency, type: input.type };
    if (existing) {
      const changes = diff(existing, values, shareKey(existingShares), shareKey(result.shares));
      if (changes.length) {
        await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: "expense.update", payload: { ...summary, changes } });
      }
    } else {
      await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: "expense.create", payload: summary });
    }
    await touch(tx, g.id);
    return id;
  });
}

export async function deleteExpense(g: GroupRow, expenseId: string, actorId?: string | null) {
  await db.transaction(async (tx) => {
    const [e] = await tx.update(expenses).set({ deletedAt: new Date() })
      .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, g.id), isNull(expenses.deletedAt)))
      .returning();
    if (!e) throw new ApiError(404, "That expense is already gone.");
    const actor = await resolveActor(tx, g.id, actorId);
    await tx.insert(activity).values({
      groupId: g.id, memberId: actor, action: "expense.delete",
      payload: { expenseId: e.id, title: e.title, amountMinor: e.amountMinor, currency: e.currency, type: e.type },
    });
    await touch(tx, g.id);
  });
}

export async function restoreExpense(g: GroupRow, expenseId: string, actorId?: string | null) {
  await db.transaction(async (tx) => {
    const [e] = await tx.update(expenses).set({ deletedAt: null, updatedAt: new Date() })
      .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, g.id), isNotNull(expenses.deletedAt)))
      .returning();
    if (!e) throw new ApiError(404, "Nothing to restore.");
    const actor = await resolveActor(tx, g.id, actorId);

    // Bring back anyone who was removed after this expense was deleted,
    // otherwise they'd carry a balance while hidden.
    const involved = await tx.select({ id: expenseShares.memberId }).from(expenseShares).where(eq(expenseShares.expenseId, e.id));
    const ids = [...new Set([e.paidByMemberId, ...involved.map((r) => r.id)])];
    const revived = await tx.update(members).set({ archived: false })
      .where(and(inArray(members.id, ids), eq(members.archived, true)))
      .returning({ id: members.id, name: members.name });

    await tx.insert(activity).values({
      groupId: g.id, memberId: actor, action: "expense.restore",
      payload: { expenseId: e.id, title: e.title, amountMinor: e.amountMinor, currency: e.currency, type: e.type },
    });
    for (const m of revived) {
      await tx.insert(activity).values({ groupId: g.id, memberId: actor, action: "member.unarchive", payload: { memberId: m.id, name: m.name } });
    }
    await touch(tx, g.id);
  });
}

export async function listActivity(g: GroupRow, before?: string): Promise<{ entries: ActivityDTO[]; deleted: DeletedExpenseDTO[]; next: string | null }> {
  const cursor = before && !Number.isNaN(Date.parse(before)) ? new Date(before) : null;
  const where = cursor ? and(eq(activity.groupId, g.id), lt(activity.createdAt, cursor)) : eq(activity.groupId, g.id);
  const [rows, deleted] = await Promise.all([
    db.select().from(activity).where(where).orderBy(desc(activity.createdAt)).limit(101),
    cursor ? Promise.resolve([]) : db.select({
      id: expenses.id, title: expenses.title, type: expenses.type, amountMinor: expenses.amountMinor,
      currency: expenses.currency, deletedAt: expenses.deletedAt,
    }).from(expenses).where(and(eq(expenses.groupId, g.id), isNotNull(expenses.deletedAt))).orderBy(desc(expenses.deletedAt)).limit(200),
  ]);
  const page = rows.slice(0, 100);
  return {
    entries: page.map((r) => ({ id: r.id, memberId: r.memberId, action: r.action, payload: r.payload as Record<string, unknown>, createdAt: r.createdAt.toISOString() })),
    deleted: deleted.map((d) => ({ ...d, deletedAt: d.deletedAt!.toISOString() })),
    next: rows.length > 100 ? page[page.length - 1].createdAt.toISOString() : null,
  };
}

/** Reserves one receipt scan. Returns false if the pass is inactive or used up. */
export async function consumeScan(groupId: string): Promise<boolean> {
  const rows = await db.update(groups)
    .set({ scansUsed: sql`${groups.scansUsed} + 1` })
    .where(and(eq(groups.id, groupId), sql`${groups.passExpiresAt} > now()`, sql`${groups.scansUsed} < ${PASS.scans}`))
    .returning({ id: groups.id });
  return rows.length > 0;
}

export async function refundScan(groupId: string): Promise<void> {
  await db.update(groups).set({ scansUsed: sql`greatest(${groups.scansUsed} - 1, 0)` }).where(eq(groups.id, groupId));
}
