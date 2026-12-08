import "server-only";
import { createPolar } from "@polar-sh/sdk/2026-10";
import { env } from "./env";

let client: ReturnType<typeof createPolar> | null = null;

export function polar() {
  client ??= createPolar({ accessToken: env.polarToken, environment: env.polarServer, timeout: 15 });
  return client;
}
