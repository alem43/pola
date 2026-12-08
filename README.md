# Pola

Split group costs from one link. No app, no accounts, no daily limits. Optional Trip Pass (€2.99 per group) unlocks receipt scanning.

Next.js 16 (App Router) · TypeScript · Tailwind 4 · Postgres + Drizzle · Zod · Polar · Claude for receipts · Frankfurter for exchange rates.

Design: dark UI set in Funnel Display and Funnel Sans (both self-hosted, OFL). Colour has jobs: violet for actions, lime for money you're owed, coral for money you owe, and a colour per person. Tokens live in `src/app/globals.css`.

## Run it locally

Needs Node 20.9+ and pnpm. On Fedora:

```bash
sudo dnf install -y nodejs git
curl -fsSL https://get.pnpm.io/install.sh | sh - && source ~/.bashrc

pnpm install
cp .env.example .env.local   # then fill in DATABASE_URL and IP_HASH_SECRET
pnpm db:migrate
pnpm dev
```

For `DATABASE_URL`, the easiest option is a separate Neon branch called `dev`, so local testing never touches production data.

Scanning and payments stay hidden until their keys are set, so the free app works with only a database.

## Checks

```bash
pnpm test                               # unit tests: rounding, splits, balances, currency, receipt parsing
pnpm lint && pnpm typecheck
pnpm build && pnpm start                # then, in another terminal:
node scripts/smoke.mjs http://localhost:3000   # end-to-end run of every edge case in the spec
```

`smoke.mjs` creates real groups. Run it against the dev database only.

## Deploy (free)

Everything below runs on free plans. Nothing needs a credit card.

1. **Neon**: create a project in **AWS US East 2 (Ohio)**, the region Netlify's free plan runs functions in. Copy the *pooled* connection string. Run `pnpm db:migrate` once with it in `.env.local`.
2. **Netlify**: Add new site → Import from GitHub → pick the repo. Add `DATABASE_URL`, `APP_URL` (your `https://<name>.netlify.app` address) and `IP_HASH_SECRET`. Deploy. `netlify.toml` already sets the build.
3. **Trip Pass (later)**: leave the Polar and Anthropic variables empty and the paid features stay hidden. When you turn them on:
   - **Polar** (start with `POLAR_SERVER=sandbox`): create a one-time product "Trip Pass" at €2.99 and put its ID in `POLAR_PRODUCT_ID`. Create an organization access token for `POLAR_ACCESS_TOKEN`. Add a webhook endpoint `https://<your-site>/api/webhooks/polar` for `order.paid` and `order.refunded`, and copy its secret into `POLAR_WEBHOOK_SECRET`. Polar charges a fee per sale, not a monthly fee.
   - **Anthropic**: create an API key for `ANTHROPIC_API_KEY`. It's pay per use, so you need a few dollars of prepaid credit.

## Before you launch

- Fill in your legal name, address and contact email in `src/lib/site.ts`. They appear on /terms and /privacy.
- Have someone qualified read /terms and /privacy. They're written for how this app actually works, but they aren't legal advice.

## Layout

```
src/lib/        pure logic shared by server and browser (money, split, balances, validation)
src/server/     server-only code (DB queries, rate limiting, FX, receipts, Polar)
src/db/         Drizzle schema and client
src/app/api/    route handlers
src/app/g/      the group app
src/components/ UI
scripts/        smoke test, icon generator, stats queries
```

## Decisions worth knowing

- **Money** is integer minor units everywhere. Splits use largest-remainder allocation, so shares always add up exactly. Both invariants (`sum(shares) == total`, `sum(balances) == 0`) are checked in code and in tests.
- **Foreign currency**: the total is converted once, and the converted amount is split. Exact and item splits use the entered amounts as weights, so the base-currency shares still add up. Rates are stored with 12 decimals, not the spec's 8, so weak currencies (IDR, VND) stay precise.
- **Currency decimals** come from a fixed ISO 4217 table, not `Intl`. Browsers and Node can disagree (RSD, HUF), and the server has to agree with the client.
- **Identity** is the member id saved in localStorage per group. Anyone with the link can edit. Every change is logged, and deletes are soft and restorable.
- **Security**: per-request CSP nonces, `Referrer-Policy: no-referrer` (group links are secrets), noindex on /g/*, Zod validation on every input, Postgres-backed rate limits keyed by a hashed IP, signed and idempotent webhooks, and receipt photos that are processed in memory and never stored.
- **Scans** are reserved before the AI call and refunded if it fails, so two people scanning at once can't go over the limit.
- **Stats**: there are no analytics scripts. `scripts/stats.sql` has the queries for the numbers in the spec's tracking list.
