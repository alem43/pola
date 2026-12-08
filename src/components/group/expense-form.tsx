"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import { latestDate, todayLocal } from "@/lib/format";
import { convertMinor, currencyDecimals, formatMoney, parseAmount, toMajorString } from "@/lib/money";
import { computeSplit, type SplitInput } from "@/lib/split";
import type { ExpenseDTO, GroupState } from "@/lib/types";
import { LIMITS } from "@/lib/validation";
import { CurrencySelect } from "../currency-select";
import { useToast } from "../toast";
import { Avatar, Button, Chip, ErrorText, Field, Segmented, TextInput } from "../ui";
import { FxLine, useFx } from "./fx";
import { ItemsEditor, itemsTotal, newKey, type ItemDraft } from "./items-editor";
import { useGroup } from "./provider";

type Mode = "equal" | "exact" | "shares" | "items";

function lastCurrency(state: GroupState, meId: string): string | null {
  return state.expenses.find((e) => e.type === "expense" && e.paidBy === meId)?.currency ?? null;
}

export function ExpenseForm({ existing, draft }: { existing?: ExpenseDTO; draft?: { title: string; currency: string; date: string | null; items: ItemDraft[]; extras: string } }) {
  const { token, state, me, active, refresh } = useGroup();
  const router = useRouter();
  const toast = useToast();
  const base = state.group.baseCurrency;

  const selectable = useMemo(() => {
    const keep = new Set(existing ? [existing.paidBy, ...Object.keys(existing.shares)] : []);
    return state.members.filter((m) => !m.archived || keep.has(m.id));
  }, [state.members, existing]);
  const order = useMemo(() => new Map(selectable.map((m) => [m.id, m.sortOrder])), [selectable]);

  const initialMode: Mode = existing?.splitMode ?? (draft ? "items" : "equal");
  const [currency, setCurrency] = useState(existing?.currency ?? draft?.currency ?? lastCurrency(state, me.id) ?? base);
  const [amountText, setAmountText] = useState(existing ? toMajorString(existing.amountMinor, existing.currency) : "");
  const [title, setTitle] = useState(existing?.title ?? draft?.title ?? "");
  const [paidBy, setPaidBy] = useState(existing?.paidBy ?? me.id);
  const [date, setDate] = useState(existing?.date ?? draft?.date ?? todayLocal());
  const [mode, setMode] = useState<Mode>(initialMode);
  const [equalIds, setEqualIds] = useState<string[]>(
    existing?.splitMode === "equal" ? Object.keys(existing.shares) : active.map((m) => m.id),
  );
  const [exact, setExact] = useState<Record<string, string>>(
    existing?.splitMode === "exact"
      ? Object.fromEntries(Object.entries(existing.sharesOriginal ?? existing.shares).map(([id, v]) => [id, toMajorString(v, existing.currency)]))
      : {},
  );
  const [weights, setWeights] = useState<Record<string, string>>(
    existing?.splitMode === "shares" && existing.weights ? existing.weights : Object.fromEntries(active.map((m) => [m.id, "1"])),
  );
  const [items, setItemsState] = useState<ItemDraft[]>(
    draft?.items ??
      existing?.items?.map((it) => ({ key: newKey(), name: it.name, qty: it.qty, price: toMajorString(it.priceMinor, existing.currency), memberIds: it.memberIds })) ??
      [],
  );
  const [extras, setExtras] = useState(draft?.extras ?? (existing?.extrasMinor ? toMajorString(existing.extrasMinor, existing.currency) : ""));
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fx = useFx({ currency, base, date, initial: existing ? { currency: existing.currency, date: existing.date, rate: existing.fxRate } : undefined });
  const setItems = (fn: (list: ItemDraft[]) => ItemDraft[]) => setItemsState(fn);

  const amountMinor = mode === "items" ? itemsTotal(items, extras, currency) : parseAmount(amountText, currency);
  const amountBase = amountMinor && fx.rate ? convertMinor(amountMinor, currency, base, fx.rate) : null;

  const split: SplitInput | null = useMemo(() => {
    switch (mode) {
      case "equal":
        return { mode, memberIds: equalIds.filter((id) => order.has(id)) };
      case "exact": {
        const amounts = [];
        for (const m of selectable) {
          const text = exact[m.id]?.trim();
          if (!text) continue;
          const v = parseAmount(text, currency);
          if (v === null) return null;
          amounts.push({ memberId: m.id, amountMinor: v });
        }
        return { mode, amounts };
      }
      case "shares":
        return { mode, weights: selectable.map((m) => ({ memberId: m.id, weight: (weights[m.id] ?? "0").replace(",", ".") || "0" })) };
      case "items": {
        const parsed = items.map((it) => ({ name: it.name.trim() || "Item", qty: it.qty, priceMinor: parseAmount(it.price || "0", currency), memberIds: it.memberIds }));
        if (parsed.some((p) => p.priceMinor === null)) return null;
        return { mode, items: parsed as { name: string; qty: number; priceMinor: number; memberIds: string[] }[], extrasMinor: parseAmount(extras || "0", currency) ?? 0 };
      }
    }
  }, [mode, equalIds, exact, weights, items, extras, selectable, order, currency]);

  const preview = amountMinor && amountBase && split ? computeSplit(split, { amountMinor, amountBaseMinor: amountBase, order }) : null;
  const previewOriginal = preview?.ok ? Object.fromEntries(preview.shares.map((s) => [s.memberId, s.shareMinor])) : null;

  const problem =
    amountMinor === null || amountMinor <= 0
      ? mode === "items" ? "Check the item prices." : "Enter an amount."
      : fx.foreign && !fx.rate
        ? `Enter the ${currency} to ${base} rate.`
        : amountBase !== null && amountBase < 1
          ? "That converts to less than one cent."
          : !split
            ? "One of the amounts isn't a number."
            : preview && !preview.ok
              ? preview.error
              : null;
  const titleProblem = !title.trim() ? "Say what it was for." : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (problem || titleProblem || !split || !amountMinor) return;
    setBusy(true);
    setError("");
    const body = {
      actorId: me.id,
      type: "expense",
      title,
      amountMinor,
      currency,
      fxRate: fx.foreign ? fx.rate : undefined,
      paidBy,
      date,
      split: split.mode === "shares" ? { ...split, weights: split.weights.filter((w) => Number(w.weight) > 0) } : split,
    };
    try {
      const saved = existing
        ? await api<{ id: string }>(`/api/g/${token}/expenses/${existing.id}`, { method: "PATCH", body })
        : await api<{ id: string }>(`/api/g/${token}/expenses`, { body });
      await refresh();
      toast(existing ? "Changes saved" : "Added");
      router.push(`/g/${token}?added=${saved.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy(true);
    try {
      await api(`/api/g/${token}/expenses/${existing.id}?actor=${me.id}`, { method: "DELETE" });
      await refresh();
      toast(`Deleted “${existing.title}”`, {
        label: "Undo",
        run: () => {
          void api(`/api/g/${token}/expenses/${existing.id}/restore`, { body: { actorId: me.id } }).then(refresh);
        },
      });
      router.push(`/g/${token}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const decimals = currencyDecimals(currency);
  const placeholder = decimals ? `0.${"0".repeat(decimals)}` : "0";

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-xl animate-rise space-y-7 px-4 pb-36 pt-6">
      {mode !== "items" ? (
        <div>
          <label htmlFor="amount" className="label">Amount</label>
          <div className="mt-2 flex items-center gap-3 rounded-[1.75rem] bg-raised py-2 pl-5 pr-2 transition-colors focus-within:ring-2 focus-within:ring-violet">
            <input
              id="amount"
              inputMode="decimal"
              enterKeyHint="next"
              autoComplete="off"
              autoFocus={!existing}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder={placeholder}
              className="num display min-w-0 flex-1 bg-transparent py-3 text-[clamp(2.4rem,11vw,3.3rem)] leading-none outline-none placeholder:text-[#33363f]"
            />
            <div className="w-28 shrink-0">
              <CurrencySelect compact value={currency} onChange={(c) => { setCurrency(c); fx.setManual(null); }} className="!rounded-full !border-0 !bg-field font-semibold" />
            </div>
          </div>
          {amountText && amountMinor === null ? <p className="mt-1.5 text-sm text-coral">That doesn&rsquo;t look like an amount.</p> : null}
          <FxLine fx={fx} currency={currency} base={base} amountMinor={amountMinor} />
        </div>
      ) : (
        <div>
          <p className="label">Receipt total</p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-[1.75rem] bg-raised py-3 pl-5 pr-2">
            <span className="num display text-[clamp(2.2rem,10vw,3rem)] leading-none">{amountMinor !== null ? formatMoney(amountMinor, currency) : "—"}</span>
            <div className="w-28">
              <CurrencySelect compact value={currency} onChange={(c) => { setCurrency(c); fx.setManual(null); }} className="!rounded-full !border-0 !bg-field font-semibold" />
            </div>
          </div>
          <FxLine fx={fx} currency={currency} base={base} amountMinor={amountMinor} />
        </div>
      )}

      <Field label="What for?" htmlFor="title">
        <TextInput id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dinner, fuel, tickets…" maxLength={LIMITS.title} enterKeyHint="done" />
        {submitted && titleProblem ? <p className="text-sm text-coral">{titleProblem}</p> : null}
      </Field>

      <div>
        <p className="label mb-1.5">Paid by</p>
        <div className="flex flex-wrap gap-2">
          {selectable.map((m) => (
            <Chip key={m.id} on={paidBy === m.id} onClick={() => setPaidBy(m.id)} className="!pl-1.5">
              <Avatar name={m.name} index={m.sortOrder} size="sm" />
              {m.id === me.id ? "Me" : m.name}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <p className="label">Split</p>
        {mode === "items" ? (
          <ItemsEditor items={items} setItems={setItems} extras={extras} setExtras={setExtras} currency={currency} members={selectable} shares={previewOriginal} />
        ) : (
          <>
            <Segmented
              label="How to split"
              value={mode}
              onChange={setMode}
              options={[{ value: "equal", label: "Equally" }, { value: "exact", label: "Amounts" }, { value: "shares", label: "Shares" }]}
            />
            {mode === "equal" ? (
              <EqualPanel ids={equalIds} setIds={setEqualIds} members={selectable} meId={me.id} amounts={previewOriginal} currency={currency} />
            ) : mode === "exact" ? (
              <ExactPanel values={exact} setValues={setExact} members={selectable} meId={me.id} currency={currency} total={amountMinor} />
            ) : (
              <SharesPanel values={weights} setValues={setWeights} members={selectable} meId={me.id} amounts={previewOriginal} currency={currency} />
            )}
          </>
        )}
      </div>

      <Field label="Date" htmlFor="date">
        <TextInput id="date" type="date" value={date} max={latestDate()} onChange={(e) => setDate(e.target.value || todayLocal())} />
      </Field>

      {submitted && problem ? <ErrorText>{problem}</ErrorText> : null}
      <ErrorText>{error}</ErrorText>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-night via-night to-night/0 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-6">
        <div className="mx-auto flex max-w-xl gap-2 px-4">
          {existing ? (
            <Button variant="danger" onClick={remove} disabled={busy} className="!min-h-14 shrink-0">
              {confirmDelete ? "Tap to confirm" : "Delete"}
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={busy} className="!min-h-14 flex-1 text-base">
            {busy ? "Saving…" : existing ? "Save changes" : "Add expense"}
          </Button>
        </div>
      </div>
    </form>
  );
}

type PanelMember = { id: string; name: string; sortOrder: number };

function EqualPanel({ ids, setIds, members, meId, amounts, currency }: { ids: string[]; setIds: (v: string[]) => void; members: PanelMember[]; meId: string; amounts: Record<string, number> | null; currency: string }) {
  const values = amounts ? [...new Set(Object.values(amounts))].sort((a, b) => b - a) : [];
  const all = ids.length === members.length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {members.map((m) => (
          <Chip key={m.id} on={ids.includes(m.id)} onClick={() => setIds(ids.includes(m.id) ? ids.filter((x) => x !== m.id) : [...ids, m.id])} className="!pl-1.5">
            <Avatar name={m.name} index={m.sortOrder} size="sm" />
            {m.id === meId ? "Me" : m.name}
          </Chip>
        ))}
      </div>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={() => setIds(all ? [] : members.map((m) => m.id))} className="font-semibold text-violet hover:text-violet-hi">
          {all ? "Clear everyone" : "Everyone"}
        </button>
        {values.length ? (
          <span className="num text-mist">
            {values.map((v) => formatMoney(v, currency)).join(" or ")} each
          </span>
        ) : null}
      </div>
    </div>
  );
}

function ExactPanel({ values, setValues, members, meId, currency, total }: { values: Record<string, string>; setValues: (fn: (v: Record<string, string>) => Record<string, string>) => void; members: PanelMember[]; meId: string; currency: string; total: number | null }) {
  let sum = 0;
  let bad = false;
  for (const m of members) {
    const t = values[m.id]?.trim();
    if (!t) continue;
    const v = parseAmount(t, currency);
    if (v === null) bad = true;
    else sum += v;
  }
  const left = total !== null ? total - sum : null;

  return (
    <div>
      <ul className="rounded-3xl bg-raised px-4">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <Avatar name={m.name} index={m.sortOrder} size="sm" />
            <label htmlFor={`exact-${m.id}`} className="min-w-0 flex-1 truncate font-medium">{m.id === meId ? "Me" : m.name}</label>
            <input
              id={`exact-${m.id}`}
              inputMode="decimal"
              value={values[m.id] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [m.id]: e.target.value }))}
              placeholder="0"
              className="num tap w-32 rounded-2xl border border-transparent bg-field px-3 text-right focus:border-violet focus:outline-none"
            />
          </li>
        ))}
      </ul>
      <p className={`num mt-2 text-right text-sm ${bad || (left !== null && left !== 0) ? "text-coral" : "text-lime"}`}>
        {bad ? "One amount isn't a number" : left === null ? "" : left === 0 ? "Adds up" : left > 0 ? `${formatMoney(left, currency)} left to assign` : `${formatMoney(-left, currency)} too much`}
      </p>
    </div>
  );
}

function SharesPanel({ values, setValues, members, meId, amounts, currency }: { values: Record<string, string>; setValues: (fn: (v: Record<string, string>) => Record<string, string>) => void; members: PanelMember[]; meId: string; amounts: Record<string, number> | null; currency: string }) {
  const step = (id: string, d: number) =>
    setValues((v) => {
      const n = Math.max(0, Math.round((Number((v[id] ?? "0").replace(",", ".")) || 0) + d));
      return { ...v, [id]: String(Math.min(n, 1000)) };
    });
  return (
    <ul className="rounded-3xl bg-raised px-4">
      {members.map((m) => (
        <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
          <Avatar name={m.name} index={m.sortOrder} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{m.id === meId ? "Me" : m.name}</p>
            <p className="num text-xs text-mist">{amounts?.[m.id] !== undefined ? formatMoney(amounts[m.id], currency) : "no share"}</p>
          </div>
          <div className="flex items-center rounded-full bg-field p-1">
            <button type="button" aria-label={`Fewer shares for ${m.name}`} onClick={() => step(m.id, -1)} className="grid h-9 w-9 place-items-center rounded-full text-lg text-mist hover:bg-raised hover:text-chalk">−</button>
            <input
              aria-label={`Shares for ${m.name}`}
              inputMode="decimal"
              value={values[m.id] ?? "0"}
              onChange={(e) => setValues((v) => ({ ...v, [m.id]: e.target.value }))}
              className="num h-9 w-9 bg-transparent text-center font-semibold focus:outline-none"
            />
            <button type="button" aria-label={`More shares for ${m.name}`} onClick={() => step(m.id, 1)} className="grid h-9 w-9 place-items-center rounded-full text-lg text-mist hover:bg-raised hover:text-chalk">+</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
