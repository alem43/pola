import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "";
const g = globalThis as unknown as { pgClient?: postgres.Sql; neonPool?: Pool };

function connectTcp() {
  const client = (g.pgClient ??= postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false }));
  return drizzlePg(client, { schema });
}

type Db = ReturnType<typeof connectTcp>;

function connectWs(): Db {
  if (typeof WebSocket === "undefined") throw new Error('DB_DRIVER="ws" needs Node 22 or newer');
  neonConfig.webSocketConstructor = WebSocket;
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
