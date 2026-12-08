// Applies drizzle/*.sql with the same driver the app uses (DB_DRIVER="ws" = port 443).
// Same journal table as drizzle-kit migrate, so the two are interchangeable.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set in .env.local");
  process.exit(1);
}

const opts = { migrationsFolder: "drizzle" };

async function viaWs() {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-serverless");
  const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
  neonConfig.webSocketConstructor = WebSocket;
  if (process.env.NEON_WS_PROXY) {
    neonConfig.wsProxy = process.env.NEON_WS_PROXY;
    neonConfig.useSecureWebSocket = false;
    neonConfig.pipelineTLS = false;
    neonConfig.pipelineConnect = false;
  }
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 15_000 });
  try {
    await migrate(drizzle(pool), opts);
  } finally {
    await pool.end();
  }
}

async function viaTcp() {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const client = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
  try {
    await migrate(drizzle(client), opts);
  } finally {
    await client.end();
  }
}

const ws = process.env.DB_DRIVER === "ws";
try {
  await (ws ? viaWs() : viaTcp());
  console.log(`Migrations applied (${ws ? "WebSocket, port 443" : "TCP, port 5432"}).`);
} catch (err) {
  const code = err?.cause?.code ?? err?.code;
  console.error("Migration failed:", err?.cause?.message ?? err?.message ?? err);
  if (!ws && code === "ETIMEDOUT") console.error('Your network likely blocks port 5432. Add DB_DRIVER="ws" to .env.local and run again.');
  process.exit(1);
}
