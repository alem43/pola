import { z } from "zod";
import { isCurrency, MAX_MINOR, parseRate } from "./money";
import { parseWeight } from "./split";

export const LIMITS = {
  groupName: 60,
  memberName: 40,
  title: 80,
  membersPerGroup: 50,
  expensesPerGroup: 5000,
  itemsPerReceipt: 150,
} as const;

const clean = (max: number, label: string) =>
  z.string()
    .transform((s) => s.normalize("NFC").replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, `${label} is required`).max(max, `${label} is too long (max ${max})`));

export const memberName = clean(LIMITS.memberName, "Name");
export const groupName = clean(LIMITS.groupName, "Group name");
export const title = clean(LIMITS.title, "Title");

export const currency = z.string().trim().toUpperCase().refine(isCurrency, "Unknown currency");
export const id = z.uuid("Bad id");
export const minor = z.number().int("Amount must be whole minor units").positive("Amount must be more than zero").max(MAX_MINOR, "Amount is too large");
export const rate = z.string().trim().refine((s) => parseRate(s) !== null, "Exchange rate must be a positive number");

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bad date").refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return false;
  const year = d.getUTCFullYear();
  return year >= 2000 && d.getTime() <= Date.now() + 366 * 86400_000;
}, "Date is out of range");

export const TOKEN_RE = /^[A-Za-z0-9_-]{21}$/;

const uniqueNames = (names: string[]) => new Set(names.map((n) => n.toLocaleLowerCase())).size === names.length;

export const createGroupInput = z.object({
  name: groupName,
  baseCurrency: currency,
  members: z.array(memberName).min(1, "Add at least one person").max(LIMITS.membersPerGroup, `Max ${LIMITS.membersPerGroup} people`)
    .refine(uniqueNames, "Two people have the same name"),
});

const actor = id.nullable().optional();

export const addMemberInput = z.object({ name: memberName, actorId: actor });

export const patchMemberInput = z.object({
  name: memberName.optional(),
  archived: z.boolean().optional(),
  actorId: actor,
}).refine((v) => v.name !== undefined || v.archived !== undefined, "Nothing to change");

const item = z.object({
  name: clean(80, "Item name"),
  qty: z.number().int().min(1).max(999),
  priceMinor: z.number().int().min(0).max(MAX_MINOR),
  memberIds: z.array(id).max(LIMITS.membersPerGroup),
});

export const splitInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("equal"), memberIds: z.array(id).min(1, "Pick at least one person").max(LIMITS.membersPerGroup) }),
  z.object({
    mode: z.literal("exact"),
    amounts: z.array(z.object({ memberId: id, amountMinor: z.number().int().min(0).max(MAX_MINOR) })).min(1).max(LIMITS.membersPerGroup),
  }),
  z.object({
    mode: z.literal("shares"),
    weights: z.array(z.object({ memberId: id, weight: z.string().refine((w) => parseWeight(w) !== null, "Bad share") })).min(1).max(LIMITS.membersPerGroup),
  }),
  z.object({
    mode: z.literal("items"),
    items: z.array(item).min(1).max(LIMITS.itemsPerReceipt),
    extrasMinor: z.number().int().min(0).max(MAX_MINOR),
  }),
]);

export const expenseInput = z.object({
  actorId: actor,
  type: z.enum(["expense", "settlement"]).default("expense"),
  title,
  amountMinor: minor,
  currency,
  fxRate: rate.optional(),
  paidBy: id,
  date: isoDate,
  split: splitInput,
});

export type ExpenseInput = z.infer<typeof expenseInput>;

export const actorOnly = z.object({ actorId: actor });

export const deleteGroupInput = z.object({ confirmName: z.string().max(200) });

export const receiptResult = z.object({
  merchant: z.string().max(120).nullable().optional(),
  currency: z.string().max(8).nullable().optional(),
  date: z.string().max(20).nullable().optional(),
  items: z.array(z.object({
    name: z.string().max(200),
    qty: z.number().min(0).max(9999).nullable().optional(),
    price: z.number().min(-1e9).max(1e9),
  })).max(200),
  tax: z.number().min(0).max(1e9).nullable().optional(),
  tip: z.number().min(0).max(1e9).nullable().optional(),
  service: z.number().min(0).max(1e9).nullable().optional(),
  total: z.number().min(0).max(1e9).nullable().optional(),
});

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? "Invalid input";
}
