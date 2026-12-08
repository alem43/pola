"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { todayLocal } from "@/lib/format";
import { currencyDecimals, formatMoney, parseAmount, toMajorString } from "@/lib/money";
import type { ExpenseDTO } from "@/lib/types";
import { useToast } from "../toast";
import { Button, ErrorText, Field, Select, TextInput } from "../ui";
import { useGroup } from "./provider";

export function SettleForm({ existing, preset }: { existing?: ExpenseDTO; preset?: { from?: string; to?: string; amount?: number } }) {
  const { token, state, me, active, member, refresh } = useGroup();
  const router = useRouter();
  const toast = useToast();
  const base = state.group.baseCurrency;
  const valid = (id?: string | null) => (id && member(id) && !member(id)!.archived ? id : undefined);

  const existingTo = existing ? Object.keys(existing.shares)[0] : undefined;
  const [from, setFrom] = useState(existing?.paidBy ?? valid(preset?.from) ?? me.id);
  const [to, setTo] = useState(existingTo ?? valid(preset?.to) ?? active.find((m) => m.id !== (valid(preset?.from) ?? me.id))?.id ?? "");
  const [amountText, setAmountText] = useState(
    existing ? toMajorString(existing.amountBaseMinor, base) : preset?.amount && preset.amount > 0 ? toMajorString(preset.amount, base) : "",
  );
  const [date, setDate] = useState(existing?.date ?? todayLocal());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const amountMinor = parseAmount(amountText, base);
  const people = existing ? state.members.filter((m) => !m.archived || m.id === existing.paidBy || m.id === existingTo) : active;
  const label = (id: string) => (id === me.id ? `${member(id)?.name} (me)` : member(id)?.name ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!amountMinor) return setError("Enter how much was paid.");
    if (!to || from === to) return setError("Pick two different people.");
    setBusy(true);
    const body = {
      actorId: me.id,
      type: "settlement",
      title: "Payment",
      amountMinor,
      currency: base,
      paidBy: from,
      date,
      split: { mode: "exact", amounts: [{ memberId: to, amountMinor }] },
    };
    try {
      const saved = existing
        ? await api<{ id: string }>(`/api/g/${token}/expenses/${existing.id}`, { method: "PATCH", body })
        : await api<{ id: string }>(`/api/g/${token}/expenses`, { body });
      await refresh();
      toast("Payment recorded");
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
      toast("Payment deleted", { label: "Undo", run: () => void api(`/api/g/${token}/expenses/${existing.id}/restore`, { body: { actorId: me.id } }).then(refresh) });
      router.push(`/g/${token}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const d = currencyDecimals(base);

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-xl animate-rise space-y-7 px-4 pb-36 pt-6">
      <p className="text-mist">Record money that changed hands outside the app: a bank transfer, Revolut, cash.</p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        <Field label="Who paid" htmlFor="from">
          <Select id="from" value={from} onChange={(e) => setFrom(e.target.value)}>
            {people.map((m) => <option key={m.id} value={m.id}>{label(m.id)}</option>)}
          </Select>
        </Field>
        <span className="pb-3 text-xl text-dim" aria-hidden>→</span>
        <Field label="Paid to" htmlFor="to">
          <Select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
            {people.filter((m) => m.id !== from).map((m) => <option key={m.id} value={m.id}>{label(m.id)}</option>)}
          </Select>
        </Field>
      </div>

      <div>
        <label htmlFor="amount" className="label">Amount ({base})</label>
        <input
          id="amount"
          inputMode="decimal"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          placeholder={d ? `0.${"0".repeat(d)}` : "0"}
          className="num display mt-2 w-full rounded-[1.75rem] bg-raised px-5 py-4 text-[clamp(2.4rem,11vw,3.3rem)] leading-none outline-none placeholder:text-[#33363f] focus:ring-2 focus:ring-violet"
        />
        {amountMinor ? <p className="num mt-2 text-sm text-mist">{formatMoney(amountMinor, base)}</p> : null}
      </div>

      <Field label="Date" htmlFor="date">
        <TextInput id="date" type="date" value={date} onChange={(e) => setDate(e.target.value || todayLocal())} />
      </Field>

      <ErrorText>{error}</ErrorText>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-night via-night to-night/0 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-6">
        <div className="mx-auto flex max-w-xl gap-2 px-4">
          {existing ? (
            <Button variant="danger" onClick={remove} disabled={busy} className="!min-h-14 shrink-0">{confirmDelete ? "Tap to confirm" : "Delete"}</Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={busy} className="!min-h-14 flex-1 text-base">
            {busy ? "Saving…" : existing ? "Save changes" : "Record payment"}
          </Button>
        </div>
      </div>
    </form>
  );
}
