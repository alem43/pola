import "server-only";
import { currencyDecimals, isCurrency, MAX_MINOR } from "@/lib/money";
import { receiptResult } from "@/lib/validation";
import { env } from "./env";
import { ApiError } from "./http";

export type ParsedReceipt = {
  merchant: string | null;
  currency: string;
  date: string | null;
  items: { name: string; qty: number; priceMinor: number }[];
  taxMinor: number;
  tipMinor: number;
  serviceMinor: number;
  totalMinor: number | null;
};

const PROMPT = `Read this receipt and call record_receipt.

Rules:
- One entry per printed line item. "price" is the line total actually charged for that line (quantity already multiplied), as a plain number in major units (12.50, not 1250).
- Fold line discounts, coupons and deposits refunds into the line they belong to. Never output negative prices.
- "tax" is only tax added on top of the item prices. If prices already include VAT/PDV/GST (usual in Europe), tax is 0.
- "tip" is a tip or gratuity line. "service" is a service charge or cover charge line.
- "total" is the final amount paid.
- Ignore payment lines (cash, card, change), loyalty points and subtotal lines.
- "currency" is the ISO 4217 code (KM means BAM, din means RSD, kn means HRK, zł means PLN). Leave it out if you can't tell.
- Keep item names as printed but readable: fix obvious OCR noise, keep the original language.
- If the image is not a receipt, set is_receipt to false and return an empty items list.`;

const TOOL = {
  name: "record_receipt",
  description: "Record the structured contents of a purchase receipt.",
  input_schema: {
    type: "object",
    properties: {
      is_receipt: { type: "boolean" },
      merchant: { type: "string" },
      currency: { type: "string", description: "ISO 4217 code" },
      date: { type: "string", description: "YYYY-MM-DD" },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            qty: { type: "number" },
            price: { type: "number", description: "Line total in major units" },
          },
          required: ["name", "price"],
        },
      },
      tax: { type: "number" },
      tip: { type: "number" },
      service: { type: "number" },
      total: { type: "number" },
    },
    required: ["is_receipt", "items"],
  },
} as const;

const CURRENCY_ALIASES: Record<string, string> = {
  KM: "BAM", "€": "EUR", EURO: "EUR", "£": "GBP", "$": "USD", DIN: "RSD", "ZŁ": "PLN", "ZL": "PLN", "KČ": "CZK", FT: "HUF", LEI: "RON", DEN: "MKD", LEK: "ALL", TL: "TRY", "₺": "TRY",
};

export function normalizeReceipt(raw: unknown, fallbackCurrency: string): ParsedReceipt {
  const r = receiptResult.parse(raw);
  const given = r.currency?.trim().toUpperCase().replace(/\.$/, "") ?? "";
  const code = CURRENCY_ALIASES[given] ?? given;
  const currency = code && isCurrency(code) ? code : fallbackCurrency;
  const scale = 10 ** currencyDecimals(currency);
  const toMinor = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? 0 : Math.max(0, Math.min(MAX_MINOR, Math.round(n * scale))));

  const items: ParsedReceipt["items"] = [];
  for (const it of r.items) {
    const name = it.name.replace(/\s+/g, " ").trim().slice(0, 80);
    const signed = Math.round(it.price * scale);
    if (signed < 0) {
      const prev = items[items.length - 1];
      if (prev) prev.priceMinor = Math.max(0, prev.priceMinor + signed);
      continue;
    }
    if (!name) continue;
    items.push({ name, qty: Math.max(1, Math.min(999, Math.round(it.qty ?? 1))), priceMinor: Math.min(MAX_MINOR, signed) });
  }

  const date = r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !Number.isNaN(Date.parse(r.date)) ? r.date : null;
  return {
    merchant: r.merchant?.trim().slice(0, 80) || null,
    currency,
    date,
    items: items.slice(0, 150),
    taxMinor: toMinor(r.tax),
    tipMinor: toMinor(r.tip),
    serviceMinor: toMinor(r.service),
    totalMinor: r.total == null ? null : toMinor(r.total),
  };
}

type ToolUse = { type: "tool_use"; name: string; input: Record<string, unknown> };

export async function readReceipt(image: Uint8Array, mediaType: string, fallbackCurrency: string): Promise<ParsedReceipt> {
  if (!env.anthropicKey) throw new ApiError(503, "Receipt scanning isn't set up yet.");

  let res: Response;
  try {
    res = await fetch(`${env.anthropicUrl}/v1/messages`, {
      method: "POST",
      signal: AbortSignal.timeout(50_000),
      headers: {
        "content-type": "application/json",
        "x-api-key": env.anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: env.receiptModel,
        max_tokens: 4096,
        tools: [TOOL],
        tool_choice: { type: "tool", name: TOOL.name },
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: Buffer.from(image).toString("base64") } },
            { type: "text", text: PROMPT },
          ],
        }],
      }),
    });
  } catch {
    throw new ApiError(504, "Reading the receipt took too long. Try a sharper photo.");
  }

  if (!res.ok) {
    console.error("receipt model error", res.status, (await res.text()).slice(0, 500));
    throw new ApiError(502, "Couldn't read that receipt right now. Try again in a moment.");
  }

  const body = (await res.json()) as { content?: unknown[] };
  const call = body.content?.find((c): c is ToolUse => (c as ToolUse)?.type === "tool_use" && (c as ToolUse).name === TOOL.name);
  if (!call) throw new ApiError(502, "Couldn't read that receipt. Try a clearer photo.");
  if (call.input.is_receipt === false) throw new ApiError(422, "That doesn't look like a receipt.");

  try {
    const parsed = normalizeReceipt(call.input, fallbackCurrency);
    if (parsed.items.length === 0) throw new ApiError(422, "Couldn't find any items on that receipt.");
    return parsed;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, "Couldn't make sense of that receipt. Try a clearer photo.");
  }
}
