"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDay, formatRateShort } from "@/lib/format";
import { convertMinor, formatMoney, parseRate } from "@/lib/money";

type Quote = { key: string; rate: string | null; source?: string; date?: string };

/**
 * Looks up the rate for (currency -> base) on `date`. Returns the effective
 * rate, which is the manual override if the user typed one.
 */
export function useFx({ currency, base, date, initial }: { currency: string; base: string; date: string; initial?: { currency: string; date: string; rate: string } }) {
  const foreign = currency !== base;
  const key = foreign ? `${currency}|${date}` : "";
  const [quote, setQuote] = useState<Quote | null>(
    initial && initial.currency !== base ? { key: `${initial.currency}|${initial.date}`, rate: initial.rate, source: "saved" } : null,
  );
  const [manual, setManual] = useState<{ currency: string; text: string } | null>(null);

  useEffect(() => {
    if (!foreign || quote?.key === key) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const q = await api<{ rate: string | null; source?: string; date?: string }>(
          `/api/fx?from=${currency}&to=${base}&date=${date}`,
          { signal: ctrl.signal },
        );
        setQuote({ key, ...q });
      } catch (err) {
        if ((err as Error).name !== "AbortError") setQuote({ key, rate: null });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [foreign, key, quote?.key, currency, base, date]);

  const current = quote?.key === key ? quote : null;
  const manualText = manual && manual.currency === currency ? manual.text : null;
  const rate = !foreign ? "1" : manualText !== null ? (parseRate(manualText) ? manualText.trim() : null) : current?.rate ?? null;

  return {
    foreign,
    rate,
    loading: foreign && !current && manualText === null,
    failed: foreign && current?.rate === null,
    source: current?.source,
    sourceDate: current?.date,
    manualText,
    setManual: (text: string | null) => setManual(text === null ? null : { currency, text }),
  };
}

export function FxLine({ fx, currency, base, amountMinor }: { fx: ReturnType<typeof useFx>; currency: string; base: string; amountMinor: number | null }) {
  if (!fx.foreign) return null;
  const converted = amountMinor && fx.rate ? convertMinor(amountMinor, currency, base, fx.rate) : null;
  const editing = fx.manualText !== null || fx.failed;

  return (
    <div className="mt-3 px-1 text-sm">
      {fx.loading ? (
        <p className="text-mist">Looking up the {currency} rate…</p>
      ) : editing ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="num shrink-0">1 {currency} =</span>
            <input
              aria-label={`How many ${base} for one ${currency}`}
              inputMode="decimal"
              value={fx.manualText ?? ""}
              onChange={(e) => fx.setManual(e.target.value.replace(",", "."))}
              placeholder={fx.rate ?? "0.00"}
              className="num tap w-36 rounded-2xl border border-transparent bg-field px-3 focus:border-violet focus:outline-none"
              autoFocus={fx.failed && fx.manualText === null}
            />
            <span className="num">{base}</span>
          </div>
          <p className="text-mist">
            {fx.failed && fx.manualText === null ? "Couldn't find a rate for that. Type the one you got." : "Use the rate your bank or card actually charged."}
            {!fx.failed ? (
              <button type="button" onClick={() => fx.setManual(null)} className="ml-2 font-semibold text-violet hover:text-violet-hi">Use reference rate</button>
            ) : null}
          </p>
        </div>
      ) : fx.rate ? (
        <p className="text-mist">
          <span className="num text-chalk">1 {currency} = {formatRateShort(fx.rate)} {base}</span>
          {" · "}
          {fx.source === "peg" ? "fixed peg" : fx.source === "saved" ? "rate saved with this expense" : `reference rate${fx.sourceDate ? `, ${formatDay(fx.sourceDate)}` : ""}`}
          <button type="button" onClick={() => fx.setManual(fx.rate ?? "")} className="ml-2 font-semibold text-violet hover:text-violet-hi">Change</button>
        </p>
      ) : null}
      {converted ? <p className="num mt-1 font-semibold">≈ {formatMoney(converted, base)}</p> : null}
    </div>
  );
}
