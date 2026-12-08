"use client";

import { useEffect, useState } from "react";
import { Mark } from "../brand";
import { useCountUp } from "../count-up";
import { Avatar } from "../ui";

const ROWS = [
  { who: "Sam", i: 0, what: "Chalet, 2 nights", amt: "€480.00" },
  { who: "Maya", i: 1, what: "Lift passes", amt: "€312.00" },
  { who: "Leo", i: 2, what: "Groceries", amt: "€86.40" },
  { who: "Nina", i: 3, what: "Fondue and wine", amt: "€64.80" },
];

// What Nina owes after each expense is added (everything split four ways).
const OWED = [0, 12000, 19800, 21960, 17100];
const FINAL = ROWS.length + 1;

const fmt = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

/** The landing card plays out a weekend: expenses arrive one by one and the balance follows. */
export function HeroDemo() {
  // Server render shows the finished state, so the card is complete without JavaScript.
  const [step, setStep] = useState(FINAL);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));

    const play = (offset: number) => {
      at(offset, () => setStep(0));
      ROWS.forEach((_, i) => at(offset + 900 + i * 1300, () => setStep(i + 1)));
      const end = offset + 900 + ROWS.length * 1300;
      at(end, () => setStep(FINAL));
      at(end + 4200, () => play(0));
    };
    play(0);
    return () => timers.forEach(clearTimeout);
  }, []);

  const shown = useCountUp(OWED[Math.min(step, ROWS.length)], 900);
  const rows = ROWS.slice(0, Math.min(step, ROWS.length));
  const done = step === FINAL;

  return (
    <figure aria-label="Example group" className="mx-auto w-full max-w-[24rem] animate-pop rounded-[2rem] border border-line bg-raised p-3 [animation-delay:300ms] md:mx-0 md:justify-self-end">
      <div className="flex items-center justify-between px-3 pb-3 pt-2">
        <span className="flex items-center gap-2 text-sm font-semibold"><Mark size={16} /> Ski weekend, Chamonix</span>
        <span className="flex items-center gap-1.5 text-xs text-dim">
          <span className="h-1.5 w-1.5 rounded-full bg-lime motion-safe:animate-[pulse-dot_1.6s_ease-in-out_infinite]" />
          Live
        </span>
      </div>

      <div className="rounded-3xl bg-night p-5">
        <p className="text-sm font-medium text-mist">Nina, you owe</p>
        <p className={`display num mt-1 text-5xl transition-colors duration-500 ${shown ? "text-coral" : "text-dim"}`}>{fmt.format(shown / 100)}</p>
        <div className="mt-4 flex min-h-[4.5rem] flex-wrap content-start gap-2 text-xs font-semibold">
          {done ? (
            <>
              <span className="animate-pop rounded-full bg-coral px-3 py-1.5 text-night">You → Sam · €171.00</span>
              <span className="animate-pop rounded-full bg-field px-3 py-1.5 text-mist [animation-delay:120ms]">2 more payments in the group</span>
            </>
          ) : (
            <span className="rounded-full bg-field px-3 py-1.5 text-dim">{rows.length ? "Working out who owes who…" : "Waiting for the first expense"}</span>
          )}
        </div>
      </div>

      <ul className="mt-1 min-h-[16rem] px-2">
        {rows.map((r, n) => (
          <li
            key={r.what}
            className="flex animate-[row-in_550ms_cubic-bezier(0.16,1,0.3,1)_both] items-center gap-3 overflow-hidden border-b border-line py-3 last:border-0"
          >
            <span className={n === rows.length - 1 && !done ? "rounded-full motion-safe:animate-[pop_600ms_cubic-bezier(0.34,1.56,0.64,1)_both]" : ""}>
              <Avatar name={r.who} index={r.i} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.95rem] font-semibold">{r.what}</p>
              <p className="text-xs text-dim">{r.who} paid · split 4 ways</p>
            </div>
            <span className="num text-sm font-semibold">{r.amt}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
