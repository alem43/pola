import "server-only";
import { invertRate, multiplyRates, normalizeRate } from "@/lib/money";

// The convertible mark is pegged to the euro by law.
const BAM_PER_EUR = "1.95583";
const API = "https://api.frankfurter.dev/v2/rates";

export type FxQuote = { rate: string; date: string; source: "same" | "peg" | "market" };

type Row = { date: string; base: string; quote: string; rate: number };

async function fetchRate(from: string, to: string, date: string | null): Promise<{ rate: string; date: string } | null> {
  const url = new URL(API);
  url.searchParams.set("base", from);
  url.searchParams.set("quotes", to);
  if (date) url.searchParams.set("date", date);
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
      next: { revalidate: date ? 86400 : 3600 },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Row[];
    const row = Array.isArray(rows) ? rows.find((r) => r.quote === to && typeof r.rate === "number") : undefined;
    const rate = row ? normalizeRate(row.rate) : null;
    return rate && row ? { rate, date: row.date } : null;
  } catch {
    return null;
  }
}

async function market(from: string, to: string, date: string): Promise<{ rate: string; date: string } | null> {
  const today = new Date().toISOString().slice(0, 10);
  if (date < today) {
    const historical = await fetchRate(from, to, date);
    if (historical) return historical;
  }
  return fetchRate(from, to, null);
}

/** Price of one unit of `from` in `to`, for the given day. Null means "ask the user". */
export async function getRate(from: string, to: string, date: string): Promise<FxQuote | null> {
  if (from === to) return { rate: "1", date, source: "same" };

  const pair = `${from}/${to}`;
  if (pair === "EUR/BAM") return { rate: BAM_PER_EUR, date, source: "peg" };
  if (pair === "BAM/EUR") return { rate: invertRate(BAM_PER_EUR)!, date, source: "peg" };

  if (from === "BAM") {
    const leg = await market("EUR", to, date);
    const rate = leg && multiplyRates(invertRate(BAM_PER_EUR)!, leg.rate);
    return rate && leg ? { rate, date: leg.date, source: "market" } : null;
  }
  if (to === "BAM") {
    const leg = await market(from, "EUR", date);
    const rate = leg && multiplyRates(leg.rate, BAM_PER_EUR);
    return rate && leg ? { rate, date: leg.date, source: "market" } : null;
  }

  const q = await market(from, to, date);
  return q ? { ...q, source: "market" } : null;
}
