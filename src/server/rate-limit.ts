import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ApiError } from "./http";
import { env } from "./env";

export const LIMITS = {
  createGroup: { limit: 10, windowSec: 3600 },
  write: { limit: 150, windowSec: 600 },
  fx: { limit: 120, windowSec: 600 },
  scan: { limit: 20, windowSec: 3600 },
  checkout: { limit: 20, windowSec: 3600 },
} as const;

export function clientIp(req: Request): string {
  // Set by the hosting platform, not by the browser (Netlify, then Vercel).
  const real = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || "unknown";
}

// IPs are never stored in the clear: only a keyed hash, and only for the window.
function ipKey(ip: string): string {
  return createHash("sha256").update(`${env.ipHashSecret}|${ip}`).digest("base64url").slice(0, 24);
}

export async function rateLimit(req: Request, bucket: keyof typeof LIMITS): Promise<void> {
  const { limit, windowSec } = LIMITS[bucket];
  const key = `${bucket}:${ipKey(clientIp(req))}`;
  const result = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - ${windowSec} * interval '1 second' then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - ${windowSec} * interval '1 second' then now() else rate_limits.window_start end
    returning count`);
  if (Math.random() < 0.01) {
    await db.execute(sql`delete from rate_limits where window_start < now() - interval '1 day'`);
  }
  // postgres-js returns an array of rows, the Neon WebSocket driver returns { rows }.
  const rows: { count: number }[] = Array.isArray(result) ? result : (result as unknown as { rows: { count: number }[] }).rows;
  if (Number(rows[0]?.count ?? 0) > limit) throw new ApiError(429, "Slow down a little and try again in a minute.");
}
