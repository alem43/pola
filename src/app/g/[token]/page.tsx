"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { GroupBar } from "@/components/group/bar";
import { useGroup } from "@/components/group/provider";
import { shareGroup } from "@/components/group/share";
import { useCountUp } from "@/components/count-up";
import { Confetti } from "@/components/group/confetti";
import { useToast } from "@/components/toast";
import { Avatar, Button, ButtonLink, Note } from "@/components/ui";
import { formatDay } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { ExpenseDTO, MemberDTO } from "@/lib/types";

export default function GroupHome() {
  return (
    <>
      <GroupBar />
      <main className="mx-auto max-w-xl px-4 pb-36 pt-4">
        <Suspense fallback={null}>
          <Welcome />
        </Suspense>
        <OfflineNote />
        <Balance />
        <Suspense fallback={<Ledger added={null} />}>
          <LedgerWithHighlight />
        </Suspense>
      </main>
      <ActionBar />
    </>
  );
}

function Welcome() {
  const params = useSearchParams();
  const { token, state } = useGroup();
  const toast = useToast();
  if (!params.get("welcome")) return null;
  return (
    <section className="mb-4 animate-rise rounded-3xl bg-violet p-5 text-night">
      <p className="font-display text-xl font-bold tracking-tight">Group created. Now send the link.</p>
      <p className="mt-1 text-sm text-night/75">Everyone opens it, taps their name, and they&rsquo;re in.</p>
      <Button variant="light" className="mt-4 w-full !bg-night !text-chalk" onClick={() => shareGroup(token, state.group.name, toast)}>
        Share the link
      </Button>
    </section>
  );
}

function OfflineNote() {
  const { offline } = useGroup();
  if (!offline) return null;
  return <div className="mb-4"><Note>You&rsquo;re offline. Showing the last copy saved on this phone.</Note></div>;
}

function Balance() {
  const { token, state, me, nameOf, member } = useGroup();
  const base = state.group.baseCurrency;
  const mine = state.balances[me.id] ?? 0;
  const shown = useCountUp(Math.abs(mine));
  const tone = mine > 0 ? "text-lime" : mine < 0 ? "text-coral" : "text-chalk";
  const headline = mine > 0 ? "You're owed" : mine < 0 ? "You owe" : "You're all square";

  return (
    <section aria-label="Your balance" className="relative animate-pop rounded-[1.75rem] bg-raised p-5">
      {state.transfers.length === 0 && state.expenses.length > 0 ? <Confetti id={`${token}:${state.expenses.length}`} /> : null}
      <div className="flex items-center gap-3">
        <Avatar name={me.name} index={me.sortOrder} size="sm" />
        <p className="text-sm font-medium text-mist">{me.name}, {headline.charAt(0).toLowerCase() + headline.slice(1)}</p>
      </div>
      <p className={`display num mt-3 text-[clamp(2.9rem,13vw,3.9rem)] ${tone}`}>{formatMoney(shown, base)}</p>

      <div className="mt-5 border-t border-line pt-4">
        <p className="label mb-2">To square up</p>
        {state.transfers.length === 0 ? (
          <p className="py-1 text-mist">{state.expenses.length ? "Nobody owes anybody. Nice." : "Add an expense and this fills in."}</p>
        ) : (
          <ul className="space-y-1">
            {state.transfers.map((t, i) => {
              const mineOut = t.from === me.id;
              const mineIn = t.to === me.id;
              const from = member(t.from);
              const to = member(t.to);
              return (
                <li key={`${t.from}-${t.to}`} className={`flex animate-rise items-center gap-3 rounded-2xl py-2 ${mineOut || mineIn ? "" : "opacity-70"}`} style={{ animationDelay: `${200 + i * 60}ms` }}>
                  <span className="flex shrink-0 items-center -space-x-2">
                    {from ? <Avatar name={from.name} index={from.sortOrder} size="sm" /> : null}
                    {to ? <span className="rounded-full ring-2 ring-raised"><Avatar name={to.name} index={to.sortOrder} size="sm" /></span> : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.95rem]">
                    <span className="font-semibold">{mineOut ? "You" : nameOf(t.from)}</span>
                    <span className="mx-1.5 text-dim">→</span>
                    <span className="font-semibold">{mineIn ? "you" : nameOf(t.to)}</span>
                  </span>
                  <span className={`num text-[0.95rem] font-semibold ${mineOut ? "text-coral" : mineIn ? "text-lime" : ""}`}>{formatMoney(t.amountMinor, base)}</span>
                  <Link
                    href={`/g/${token}/settle?from=${t.from}&to=${t.to}&amount=${t.amountMinor}`}
                    className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold transition-colors ${mineOut || mineIn ? "bg-chalk text-night hover:bg-white" : "border border-line text-mist hover:text-chalk"}`}
                  >
                    Paid
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function LedgerWithHighlight() {
  const params = useSearchParams();
  const router = useRouter();
  const { token } = useGroup();
  const added = params.get("added");
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => router.replace(`/g/${token}`, { scroll: false }), 2600);
    return () => clearTimeout(t);
  }, [added, router, token]);
  return <Ledger added={added} />;
}

function Ledger({ added }: { added: string | null }) {
  const { token, state, me, nameOf, member } = useGroup();
  const base = state.group.baseCurrency;

  const { days, spent } = useMemo(() => {
    const map = new Map<string, ExpenseDTO[]>();
    let total = 0;
    for (const e of state.expenses) {
      if (e.type === "expense") total += e.amountBaseMinor;
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return { days: [...map.entries()], spent: total };
  }, [state.expenses]);

  if (state.expenses.length === 0) {
    return (
      <section className="mt-12 animate-rise px-1 [animation-delay:200ms]">
        <h2 className="display text-4xl">Nothing logged yet</h2>
        <p className="mt-3 text-mist">Start with whatever came first: the deposit, the fuel, the first round.</p>
      </section>
    );
  }

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between px-1 pb-1">
        <h2 className="font-display text-xl font-bold tracking-tight">Expenses</h2>
        <p className="num text-sm text-mist">{formatMoney(spent, base)} spent</p>
      </div>
      {days.map(([day, list], d) => (
        <div key={day}>
          <p className="label px-1 pb-1 pt-5">{formatDay(day)}</p>
          <ul>
            {list.map((e, i) => (
              <li key={e.id} className="animate-rise" style={{ animationDelay: `${Math.min(d * 3 + i, 12) * 35 + 150}ms` }}>
                <Link href={`/g/${token}/e/${e.id}`} className={`group -mx-1 flex items-center gap-3 rounded-2xl px-2 py-3 transition duration-150 hover:bg-raised active:scale-[0.99] ${e.id === added ? "animate-[flash_2.4s_ease-out_both]" : ""}`}>
                  <Row e={e} meId={me.id} nameOf={nameOf} payer={member(e.paidBy)} base={base} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

type RowProps = { e: ExpenseDTO; meId: string; nameOf: (id: string) => string; payer?: MemberDTO; base: string };

function Row({ e, meId, nameOf, payer, base }: RowProps) {
  if (e.type === "settlement") {
    const to = Object.keys(e.shares)[0];
    return (
      <>
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-dashed border-edge text-sm text-mist">⇄</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-mist">
            <span className="font-semibold text-chalk">{e.paidBy === meId ? "You" : nameOf(e.paidBy)}</span> paid{" "}
            <span className="font-semibold text-chalk">{to === meId ? "you" : nameOf(to)}</span>
          </p>
          <p className="text-xs text-dim">Payment</p>
        </div>
        <p className="num shrink-0 text-sm text-mist">{formatMoney(e.amountBaseMinor, base)}</p>
      </>
    );
  }

  const myShare = e.shares[meId];
  const paidByMe = e.paidBy === meId;
  const people = Object.keys(e.shares).length;
  const net = (paidByMe ? e.amountBaseMinor : 0) - (myShare ?? 0);
  const foreign = e.currency !== base;

  return (
    <>
      {payer ? <Avatar name={payer.name} index={payer.sortOrder} /> : null}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{e.title}</p>
        <p className="mt-0.5 truncate text-xs text-dim">
          {paidByMe ? "You" : nameOf(e.paidBy)} paid · {e.splitMode === "items" ? "by receipt" : people === 1 ? "for one person" : `split ${people} ways`}
          {foreign ? ` · ${formatMoney(e.amountMinor, e.currency)}` : ""}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="num font-semibold">{formatMoney(e.amountBaseMinor, base)}</p>
        <p className={`num mt-0.5 text-xs font-medium ${net > 0 ? "text-lime" : net < 0 ? "text-coral" : "text-dim"}`}>
          {myShare === undefined && !paidByMe ? "not in it" : net > 0 ? `+${formatMoney(net, base)}` : net < 0 ? `−${formatMoney(-net, base)}` : "even"}
        </p>
      </div>
    </>
  );
}

function ActionBar() {
  const { token, state } = useGroup();
  const scan = state.group.features.scan;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 animate-[rise_400ms_cubic-bezier(0.16,1,0.3,1)_200ms_both] bg-gradient-to-t from-night via-night to-night/0 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-6">
      <div className="mx-auto flex max-w-xl gap-2 px-4">
        {scan ? (
          <ButtonLink href={`/g/${token}/scan`} variant="outline" className="!min-h-14 shrink-0 bg-raised !px-5">
            Scan
          </ButtonLink>
        ) : null}
        <ButtonLink href={`/g/${token}/add`} className="!min-h-14 flex-1 text-base">
          + Add expense
        </ButtonLink>
      </div>
    </div>
  );
}
