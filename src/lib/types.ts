import type { Transfer } from "./balances";

export type MemberDTO = { id: string; name: string; sortOrder: number; archived: boolean };

export type ItemDTO = { name: string; qty: number; priceMinor: number; memberIds: string[] };

export type ExpenseDTO = {
  id: string;
  type: "expense" | "settlement";
  title: string;
  amountMinor: number;
  currency: string;
  fxRate: string;
  amountBaseMinor: number;
  paidBy: string;
  splitMode: "equal" | "exact" | "shares" | "items";
  date: string;
  createdAt: string;
  updatedAt: string;
  /** memberId -> share in the base currency */
  shares: Record<string, number>;
  /** memberId -> share in the expense currency. Omitted when it equals `shares`. */
  sharesOriginal?: Record<string, number>;
  weights?: Record<string, string>;
  items?: ItemDTO[];
  extrasMinor?: number;
};

export type PassDTO = { active: boolean; expiresAt: string | null; scansLeft: number };

export type GroupState = {
  group: {
    name: string;
    baseCurrency: string;
    createdAt: string;
    pass: PassDTO;
    features: { scan: boolean; checkout: boolean };
  };
  members: MemberDTO[];
  expenses: ExpenseDTO[];
  balances: Record<string, number>;
  transfers: Transfer[];
};

export type ActivityDTO = {
  id: string;
  memberId: string | null;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type DeletedExpenseDTO = {
  id: string;
  title: string;
  type: "expense" | "settlement";
  amountMinor: number;
  currency: string;
  deletedAt: string;
};
