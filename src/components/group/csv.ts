import { toMajorString } from "@/lib/money";
import type { GroupState } from "@/lib/types";

const cell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formula injection and quote everything else safely.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function exportCsv(state: GroupState) {
  const base = state.group.baseCurrency;
  const names = new Map(state.members.map((m) => [m.id, m.name]));
  const header = ["Date", "Title", "Type", "Paid by", "Amount", "Currency", "Rate", `Amount (${base})`, ...state.members.map((m) => `${m.name} (${base})`)];
  const rows = [...state.expenses].reverse().map((e) => [
    e.date,
    e.title,
    e.type === "settlement" ? "payment" : "expense",
    names.get(e.paidBy) ?? "",
    toMajorString(e.amountMinor, e.currency),
    e.currency,
    e.fxRate,
    toMajorString(e.amountBaseMinor, base),
    ...state.members.map((m) => (e.shares[m.id] !== undefined ? toMajorString(e.shares[m.id], base) : "")),
  ]);
  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.group.name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "group"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
