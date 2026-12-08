import { z } from "zod";
import { getRate } from "@/server/fx";
import { json, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { currency, isoDate } from "@/lib/validation";

const query = z.object({ from: currency, to: currency, date: isoDate.optional() });

export const GET = route(async (req) => {
  await rateLimit(req, "fx");
  const { searchParams } = new URL(req.url);
  const q = query.parse({ from: searchParams.get("from"), to: searchParams.get("to"), date: searchParams.get("date") ?? undefined });
  const quote = await getRate(q.from, q.to, q.date ?? new Date().toISOString().slice(0, 10));
  return json(quote ?? { rate: null }, 200, quote ? { "Cache-Control": "public, max-age=600" } : {});
});
