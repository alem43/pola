import { sql } from "drizzle-orm";
import {
  bigint, boolean, char, check, date, index, integer, jsonb, numeric,
  pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

export const expenseType = pgEnum("expense_type", ["expense", "settlement"]);
export const splitMode = pgEnum("split_mode", ["equal", "exact", "shares", "items"]);

const tz = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => tz("created_at").notNull().defaultNow();
// Money is integer minor units. "number" mode is safe: amounts are capped at 1e12.
const money = (name: string) => bigint(name, { mode: "number" });

export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  token: text("token").notNull().unique(),
  name: text("name").notNull(),
  baseCurrency: char("base_currency", { length: 3 }).notNull(),
  passExpiresAt: tz("pass_expires_at"),
  scansUsed: integer("scans_used").notNull().default(0),
  lastActivityAt: tz("last_activity_at").notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [check("groups_scans_used_check", sql`${t.scansUsed} >= 0`)]);

export const members = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [
  index("members_group_idx").on(t.groupId),
  uniqueIndex("members_group_name_uq").on(t.groupId, sql`lower(${t.name})`),
]);

export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  type: expenseType("type").notNull().default("expense"),
  title: text("title").notNull(),
  amountMinor: money("amount_minor").notNull(),
  currency: char("currency", { length: 3 }).notNull(),
  fxRate: numeric("fx_rate", { precision: 24, scale: 12 }).notNull(),
  amountBaseMinor: money("amount_base_minor").notNull(),
  extrasMinor: money("extras_minor"),
  paidByMemberId: uuid("paid_by_member_id").notNull().references(() => members.id),
  splitMode: splitMode("split_mode").notNull(),
  expenseDate: date("expense_date").notNull(),
  createdByMemberId: uuid("created_by_member_id").references(() => members.id, { onDelete: "set null" }),
  deletedAt: tz("deleted_at"),
  createdAt: createdAt(),
  updatedAt: tz("updated_at").notNull().defaultNow(),
}, (t) => [
  index("expenses_group_idx").on(t.groupId, t.expenseDate),
  check("expenses_amount_check", sql`${t.amountMinor} > 0 and ${t.amountBaseMinor} > 0`),
]);

export const expenseShares = pgTable("expense_shares", {
  expenseId: uuid("expense_id").notNull().references(() => expenses.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id),
  shareMinor: money("share_minor").notNull(),
  shareBaseMinor: money("share_base_minor").notNull(),
  weight: numeric("weight", { precision: 8, scale: 2 }),
}, (t) => [
  primaryKey({ columns: [t.expenseId, t.memberId] }),
  index("shares_member_idx").on(t.memberId),
  check("shares_nonnegative_check", sql`${t.shareMinor} >= 0 and ${t.shareBaseMinor} >= 0`),
]);

export const receiptItems = pgTable("receipt_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  expenseId: uuid("expense_id").notNull().references(() => expenses.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  name: text("name").notNull(),
  qty: integer("qty").notNull().default(1),
  // Line total in the expense currency, not unit price.
  priceMinor: money("price_minor").notNull(),
}, (t) => [index("receipt_items_expense_idx").on(t.expenseId)]);

export const receiptItemMembers = pgTable("receipt_item_members", {
  itemId: uuid("item_id").notNull().references(() => receiptItems.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id),
}, (t) => [primaryKey({ columns: [t.itemId, t.memberId] })]);

export const activity = pgTable("activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  payload: jsonb("payload").notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("activity_group_idx").on(t.groupId, t.createdAt)]);

// Maps a Polar checkout back to its group, in case order metadata is missing.
export const passCheckouts = pgTable("pass_checkouts", {
  checkoutId: text("checkout_id").primaryKey(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
});

// Webhook idempotency. Key is "<event>:<order id>".
export const processedEvents = pgTable("processed_events", {
  key: text("key").primaryKey(),
  groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: tz("window_start").notNull(),
  count: integer("count").notNull(),
});
