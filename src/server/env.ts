import "server-only";

export const env = {
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  ipHashSecret: process.env.IP_HASH_SECRET ?? "",
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicUrl: (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, ""),
  receiptModel: process.env.RECEIPT_MODEL || "claude-sonnet-5-5",
  polarToken: process.env.POLAR_ACCESS_TOKEN ?? "",
  polarProductId: process.env.POLAR_PRODUCT_ID ?? "",
  polarWebhookSecret: process.env.POLAR_WEBHOOK_SECRET ?? "",
  polarServer: process.env.POLAR_SERVER === "production" ? "production" : "sandbox",
} as const;

export const features = {
  scan: Boolean(env.anthropicKey),
  checkout: Boolean(env.polarToken && env.polarProductId && env.polarWebhookSecret),
};
