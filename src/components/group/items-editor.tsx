"use client";

import { formatMoney, parseAmount } from "@/lib/money";
import type { MemberDTO } from "@/lib/types";
import { LIMITS } from "@/lib/validation";

export type ItemDraft = { key: string; name: string; qty: number; price: string; memberIds: string[] };

let seq = 0;
export const newKey = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`;

export function itemsTotal(items: ItemDraft[], extras: string, currency: string): number | null {
  let sum = parseAmount(extras || "0", currency);
  if (sum === null) return null;
  for (const it of items) {
    const p = parseAmount(it.price || "0", currency);
    if (p === null) return null;
    sum += p;
  }
  return sum;
}

export function ItemsEditor({
  items, setItems, extras, setExtras, currency, members, shares,
}: {
  items: ItemDraft[];
  setItems: (fn: (items: ItemDraft[]) => ItemDraft[]) => void;
  extras: string;
  setExtras: (v: string) => void;
  currency: string;
  members: MemberDTO[];
  shares: Record<string, number> | null;
}) {
  const update = (key: string, patch: Partial<ItemDraft>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const toggle = (key: string, id: string) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, memberIds: it.memberIds.includes(id) ? it.memberIds.filter((x) => x !== id) : [...it.memberIds, id] } : it)));
  const everyone = members.map((m) => m.id);
  const unassigned = items.filter((it) => it.memberIds.length === 0).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-mist">Tap who had each item. Shared items are split between everyone you tap.</p>
      {unassigned > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber/12 px-4 py-3 text-sm text-amber">
          <span>{unassigned === 1 ? "1 item has nobody on it yet." : `${unassigned} items have nobody on them yet.`}</span>
          <button type="button" className="shrink-0 font-semibold text-violet hover:text-violet-hi" onClick={() => setItems((list) => list.map((it) => (it.memberIds.length ? it : { ...it, memberIds: everyone })))}>
            Give to everyone
          </button>
        </div>
      ) : null}

      <ul className="overflow-hidden rounded-3xl bg-raised px-3">
        {items.map((it, i) => {
          const priceOk = parseAmount(it.price || "0", currency) !== null;
          return (
            <li key={it.key} className="border-b border-line py-3 last:border-0">
              <div className="flex gap-2">
                <input
                  aria-label={`Item ${i + 1} name`}
                  value={it.name}
                  maxLength={80}
                  onChange={(e) => update(it.key, { name: e.target.value })}
                  className="tap min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 font-semibold hover:border-line focus:border-violet focus:bg-field focus:outline-none"
                />
                <input
                  aria-label={`Item ${i + 1} price`}
                  inputMode="decimal"
                  value={it.price}
                  onChange={(e) => update(it.key, { price: e.target.value })}
                  className={`num tap w-28 rounded-2xl border bg-field px-3 text-right focus:outline-none ${priceOk ? "border-transparent focus:border-violet" : "border-coral"}`}
                />
                <button type="button" aria-label={`Remove ${it.name || "item"}`} className="tap w-10 text-dim hover:text-violet" onClick={() => setItems((list) => list.filter((x) => x.key !== it.key))}>
                  ✕
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 pl-1">
                {members.map((m) => {
                  const on = it.memberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(it.key, m.id)}
                      className={`min-h-9 rounded-full border px-3 text-sm font-medium transition-colors ${on ? "border-chalk bg-chalk text-night" : "border-line text-mist hover:border-edge hover:text-chalk"}`}
                    >
                      {m.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => update(it.key, { memberIds: it.memberIds.length === members.length ? [] : everyone })}
                  className="min-h-9 px-2 text-sm font-semibold text-violet"
                >
                  {it.memberIds.length === members.length ? "Clear" : "All"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {items.length < LIMITS.itemsPerReceipt ? (
        <button
          type="button"
          className="tap text-sm font-semibold text-violet underline-offset-4 hover:underline"
          onClick={() => setItems((list) => [...list, { key: newKey(), name: "", qty: 1, price: "", memberIds: [] }])}
        >
          + Add an item
        </button>
      ) : null}

      <div className="flex items-center justify-between gap-3 rounded-3xl bg-raised px-4 py-3">
        <label htmlFor="extras" className="text-sm">
          Tax, tip and service
          <span className="block text-xs text-dim">Shared in proportion to what each person had</span>
        </label>
        <input
          id="extras"
          inputMode="decimal"
          value={extras}
          onChange={(e) => setExtras(e.target.value)}
          placeholder="0"
          className="num tap w-28 rounded-2xl border border-transparent bg-field px-3 text-right focus:border-violet focus:outline-none"
        />
      </div>

      {shares ? (
        <div className="rounded-3xl bg-raised p-4">
          <p className="label mb-1">Each person</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {members.filter((m) => shares[m.id]).map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span className="truncate">{m.name}</span>
                <span className="num">{formatMoney(shares[m.id], currency)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
