import "server-only";
import { z } from "zod";
import { firstIssue } from "@/lib/validation";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

export function route<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return json({ error: err.message }, err.status, err.status === 429 ? { "Retry-After": "60" } : {});
      if (err instanceof z.ZodError) return json({ error: firstIssue(err) }, 400);
      if (isUniqueViolation(err)) return json({ error: "That name is already taken in this group" }, 409);
      console.error(err);
      // In development, say what actually broke. Production never leaks internals.
      const hint = process.env.NODE_ENV === "development" ? ` [dev] ${devHint(err)}` : "";
      return json({ error: `Something went wrong on our side. Try again.${hint}` }, 500);
    }
  };
}

type PgLike = { code?: string; message?: string; cause?: PgLike };

function devHint(err: unknown): string {
  const e = err as PgLike;
  const code = e?.cause?.code ?? e?.code;
  const message = e?.cause?.message ?? e?.message ?? String(err);
  if (!process.env.DATABASE_URL) return "DATABASE_URL isn't set. Add it to .env.local and restart pnpm dev.";
  if (code === "42P01") return "Database tables are missing. Run: pnpm db:migrate";
  if (code === "28P01") return "Database login failed. Copy the connection string from Neon again.";
  if (code === "3D000") return "That database doesn't exist. Check the name at the end of DATABASE_URL.";
  if (process.env.DB_DRIVER === "ws" && /network error|non-101|websocket/i.test(message)) return "Can't reach Neon over WebSocket. Check that DATABASE_URL is your Neon connection string and you're online.";
  if (code === "ETIMEDOUT" && process.env.DB_DRIVER !== "ws") return `Can't reach the database (ETIMEDOUT). Your network likely blocks port 5432. Add DB_DRIVER="ws" to .env.local and restart pnpm dev.`;
  if (code === "ENOTFOUND" || code === "ECONNREFUSED" || code === "ETIMEDOUT") return `Can't reach the database (${code}). Check DATABASE_URL in .env.local.`;
  return message.slice(0, 300);
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T, maxBytes = 64 * 1024): Promise<z.infer<T>> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "Expected JSON");
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new ApiError(413, "Request is too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "Request is too large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError(400, "Malformed JSON");
  }
  return schema.parse(body);
}
