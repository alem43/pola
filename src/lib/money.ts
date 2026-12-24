import { CURRENCY_DATA } from "./currency-data";

export const MAX_MINOR = 1_000_000_000_000;

export const RATE_SCALE = 12;
const RATE_FACTOR = 10n ** BigInt(RATE_SCALE);

export const POPULAR_CURRENCIES = [
  "USD", "EUR", "GBP", "CAD", "AUD", "CHF", "SEK", "NOK", "DKK", "PLN",
  "CZK", "HUF", "JPY", "NZD", "MXN", "SGD", "AED", "THB", "TRY", "ZAR",
] as const;

export function isCurrency(code: string): boolean {
  return Object.hasOwn(CURRENCY_DATA, code);
}

export function currencyDecimals(code: string): number {
  return CURRENCY_DATA[code]?.[0] ?? 2;
}

export function currencyName(code: string): string {
  return CURRENCY_DATA[code]?.[1] ?? code;
}

export function allCurrencies(): string[] {
  return Object.keys(CURRENCY_DATA);
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: string): Intl.NumberFormat {
  let f = formatters.get(currency);
  if (!f) {
    const d = currencyDecimals(currency);
    f = new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
    formatters.set(currency, f);
  }
  return f;
}

export function formatMoney(minor: number, currency: string): string {
  return formatter(currency).format(minor / 10 ** currencyDecimals(currency));
}

export function toMajorString(minor: number, currency: string): string {
  const d = currencyDecimals(currency);
  const neg = minor < 0;
  const s = String(Math.abs(minor)).padStart(d + 1, "0");
  const out = d === 0 ? s : `${s.slice(0, -d)}.${s.slice(-d)}`;
  return neg ? `-${out}` : out;
}

export function parseAmount(input: string, currency: string): number | null {
  const d = currencyDecimals(currency);
  const s = input.trim().replace(/[\s '’]/g, "");
  if (!/^\d+([.,]\d+)*[.,]?$/.test(s) && !/^[.,]\d+$/.test(s)) return null;

  let intPart = s;
  let fracPart = "";
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last !== -1) {
    const tail = s.slice(last + 1);
    if (tail.length <= d) {
      intPart = s.slice(0, last);
      fracPart = tail;
    } else if (tail.length !== 3) {
      return null;
    }
  }
  intPart = intPart.replace(/[.,]/g, "") || "0";
  if (!/^\d+$/.test(intPart) || intPart.length > 15) return null;

  const minor = Number(intPart) * 10 ** d + Number((fracPart + "0".repeat(d)).slice(0, d) || "0");
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null;
  return minor;
}

export function parseRate(rate: string): bigint | null {
  const m = /^(\d{1,12})(?:\.(\d{1,12}))?$/.exec(rate.trim());
  if (!m) return null;
  const scaled = BigInt(m[1]) * RATE_FACTOR + BigInt((m[2] ?? "").padEnd(RATE_SCALE, "0"));
  return scaled > 0n ? scaled : null;
}

export function formatRate(scaled: bigint): string {
  const int = scaled / RATE_FACTOR;
  const frac = (scaled % RATE_FACTOR).toString().padStart(RATE_SCALE, "0").replace(/0+$/, "");
  return frac ? `${int}.${frac}` : `${int}`;
}

export function normalizeRate(value: number | string): string | null {
  const s = typeof value === "number" ? (Number.isFinite(value) && value > 0 ? value.toFixed(RATE_SCALE) : "") : value;
  const scaled = parseRate(s);
  return scaled === null ? null : formatRate(scaled);
}

export function multiplyRates(a: string, b: string): string | null {
  const x = parseRate(a);
  const y = parseRate(b);
  if (x === null || y === null) return null;
  const product = (x * y + RATE_FACTOR / 2n) / RATE_FACTOR;
  return product > 0n ? formatRate(product) : null;
}

export function invertRate(a: string): string | null {
  const x = parseRate(a);
  if (x === null) return null;
  const inv = (RATE_FACTOR * RATE_FACTOR + x / 2n) / x;
  return inv > 0n ? formatRate(inv) : null;
}

export function convertMinor(amountMinor: number, from: string, to: string, rate: string): number | null {
  const scaled = parseRate(rate);
  if (scaled === null) return null;
  const num = BigInt(amountMinor) * scaled * 10n ** BigInt(currencyDecimals(to));
  const den = RATE_FACTOR * 10n ** BigInt(currencyDecimals(from));
  return Number((num + den / 2n) / den);
}
