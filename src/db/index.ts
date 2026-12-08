import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "";
const g = globalThis as unknown as { pgClient?: postgres.Sql; neonPool?: Pool };

// Default: plain TCP on port 5432.
// prepare: false keeps this compatible with transaction-mode poolers (Neon, Supabase).
function connectTcp() {
  const client = (g.pgClient ??= postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false }));
  return drizzlePg(client, { schema });
}

type Db = ReturnType<typeof connectTcp>;

// DB_DRIVER="ws": Neon over WebSockets on port 443, for networks that block 5432.
// Same query builder; only raw db.execute() results differ in shape (see rate-limit.ts).
function connectWs(): Db {
  if (typeof WebSocket === "undefined") throw new Error('DB_DRIVER="ws" needs Node 22 or newer');
  neonConfig.webSocketConstructor = WebSocket;
  // Test hook: route through a local plain-ws proxy instead of Neon.
  if (process.env.NEON_WS_PROXY) {
    neonConfig.wsProxy = process.env.NEON_WS_PROXY;
    neonConfig.useSecureWebSocket = false;
    neonConfig.pipelineTLS = false;
    neonConfig.pipelineConnect = false;
  }
  const pool = (g.neonPool ??= new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 10_000 }));
  return drizzleNeon(pool, { schema }) as unknown as Db;
}

export const db: Db = process.env.DB_DRIVER === "ws" ? connectWs() : connectTcp();
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
