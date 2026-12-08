"use client";

import { allCurrencies, currencyName, POPULAR_CURRENCIES } from "@/lib/money";
import { Select } from "./ui";

const popular = new Set<string>(POPULAR_CURRENCIES);
const rest = allCurrencies().filter((c) => !popular.has(c));

export function CurrencySelect({ value, onChange, id, className = "", compact = false }: { value: string; onChange: (c: string) => void; id?: string; className?: string; compact?: boolean }) {
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label="Currency">
      <optgroup label="Common">
        {POPULAR_CURRENCIES.map((c) => (
          <option key={c} value={c}>{compact ? c : `${c} · ${currencyName(c)}`}</option>
        ))}
      </optgroup>
      <optgroup label="All currencies">
        {rest.map((c) => (
          <option key={c} value={c}>{compact ? c : `${c} · ${currencyName(c)}`}</option>
        ))}
      </optgroup>
    </Select>
  );
}

const REGION_CURRENCY: Record<string, string> = {
  BA: "BAM", RS: "RSD", US: "USD", GB: "GBP", CH: "CHF", TR: "TRY", HU: "HUF", CZ: "CZK", PL: "PLN",
  SE: "SEK", NO: "NOK", DK: "DKK", RO: "RON", MK: "MKD", AL: "ALL", JP: "JPY", CA: "CAD", AU: "AUD", AE: "AED",
};

export function guessCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region ?? "";
    return REGION_CURRENCY[region] ?? "EUR";
  } catch {
    return "EUR";
  }
}
