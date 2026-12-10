# Pola

Split group costs from one link. No app to install, no accounts, no daily limits.

Make a group and send the link. Everyone adds what they paid, and Pola works out the fewest payments that settle it. "Pola-pola" means half and half.

**Live:** https://pola.netlify.app
**Status:** v0.1. The free core is live. Receipt scanning and payments are built but switched off.

---

## Features

**Free, for everyone**

- **Groups from one link.** Anyone with the link joins and picks who they are. No sign-up.
- **Expenses**
  - Split equally, by exact amounts, or by shares (2 shares for a couple, 1 for everyone else).
  - Edit any expense. Deletes are soft and can be restored.
- **Any currency per expense.** Converted to the group's currency at the day's ECB rate.
  - The rate is saved with the expense, so old expenses never change.
  - If a rate is missing or the lookup fails, you type it in.
- **Balances and settling up**
  - Shows who owes what, with debts collapsed into the fewest transfers (at most n−1).
  - Record a payment in two taps.
- **Activity and export.** A log of every add, edit, delete and restore. CSV export from the group menu.
- **Installable app.** Works as a PWA from the home screen. The last loaded group stays readable offline.
- **Link previews.** Each group link shows the group name and who's in it when shared on WhatsApp, Messenger, Slack and others.

**Trip Pass (paid, off by default)**

- €2.99 per group, one time. Valid 30 days, up to 50 scans.
- Photograph a receipt. The items are read out and each person taps what they had.
- Tax, tip and service charge are split in proportion to what each person ordered.

---

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, Funnel Display + Funnel Sans (self-hosted, OFL) |
| Database | Postgres (Neon) with Drizzle ORM |
| Validation | Zod 4 on every input |
| Exchange rates | [Frankfurter](https://frankfurter.dev) (ECB data, no key) |
| Payments | [Polar](https://polar.sh) (merchant of record) |
| Receipt reading | Claude API (vision, structured tool output) |
| Hosting | Netlify |
| Tests | Vitest + an end-to-end smoke script |

---

## Getting started

You need Node 22 or newer, pnpm, and a Postgres database. A free [Neon](https://neon.tech) project works.

On Fedora:

```bash
sudo dnf install -y nodejs git
curl -fsSL https://get.pnpm.io/install.sh | sh - && source ~/.bashrc
```

Then:

```bash
git clone <repo-url> pola && cd pola
pnpm install
cp .env.example .env.local     # fill in DATABASE_URL and IP_HASH_SECRET
pnpm db:migrate                # creates the tables
pnpm dev                       # http://localhost:3000
```

Use a separate Neon branch (for example `dev`) for local work, so testing never touches real groups.

The free app needs only a database. Scanning and payments stay hidden until their keys are set.

### Environment variables

| Variable | Required | What it's for |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. On Neon, use the **pooled** one (host contains `-pooler`). |
| `APP_URL` | in production | Public URL with no trailing slash, e.g. `https://pola.netlify.app`. Used for link previews, robots.txt and checkout redirects. |
| `IP_HASH_SECRET` | recommended | Key for hashing IPs in the rate limiter. Generate with `openssl rand -base64 32`. |
| `DB_DRIVER` | no | Set to `ws` to reach Neon over port 443 instead of 5432. See below. |
| `ANTHROPIC_API_KEY` | no | Turns on receipt scanning. |
| `RECEIPT_MODEL` | no | Model used for receipts. Default `claude-sonnet-5-5`. |
| `POLAR_SERVER` | no | `sandbox` while testing, `production` when live. |
| `POLAR_ACCESS_TOKEN` | no | Polar organization access token. |
| `POLAR_PRODUCT_ID` | no | ID of the one-time Trip Pass product. |
| `POLAR_WEBHOOK_SECRET` | no | Secret of the Polar webhook endpoint. |

Checkout appears only when all three Polar values are set.

### If your network blocks port 5432

Some home routers and ISPs block outgoing Postgres traffic. The symptom is `ETIMEDOUT` on every database call.

Add this to `.env.local`:

```bash
DB_DRIVER="ws"
```

The app and `pnpm db:migrate` then talk to Neon over WebSockets on port 443, through `@neondatabase/serverless`. Queries behave the same either way. This only works with Neon and needs Node 22+.

---

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Dev server on port 3000 |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm db:migrate` | Applies `drizzle/*.sql`. Follows `DB_DRIVER`. |
| `pnpm db:generate` | Writes a new migration after changing `src/db/schema.ts` |
| `pnpm test` | Unit tests |
| `pnpm lint` / `pnpm typecheck` | ESLint, `tsc --noEmit` |
| `node scripts/smoke.mjs [url]` | End-to-end run against a live server |
| `node scripts/icons.mjs` | Regenerates the PWA icons |

---

## Testing

```bash
pnpm test
pnpm lint && pnpm typecheck
pnpm build && pnpm start
node scripts/smoke.mjs http://localhost:3000    # in a second terminal
```

The unit tests cover:
- rounding;
- every split mode;
- currency decimals and rates;
- balances and debt simplification;
- receipt parsing.

The smoke script walks through the edge cases from the spec over real HTTP. That includes:
- `10.00 / 3` and `0.01 / 3`;
- JPY and BAM in a EUR group;
- editing and restoring;
- archiving a member who still owes money;
- 20 people with 500 expenses;
- bad input;
- the paywall.

`smoke.mjs` writes real data, so point it at a dev database only. Running it several times in an hour hits the group-creation rate limit. To clear it, run `truncate rate_limits;` on the dev database.

---

## Deploying (free)

Everything runs on free plans with no card: Netlify Free, Neon Free, and Polar, which takes a fee per sale only.

1. **Neon.** Create a project in **AWS US East 2 (Ohio)**, the region Netlify's free functions run in. Copy the pooled connection string. Put it in `.env.local` and run `pnpm db:migrate` once.
2. **Netlify.** On the Apps page, choose **Import from Git** and pick the repo.
   - The project name becomes the address, `<name>.netlify.app`.
   - Add `DATABASE_URL`, `APP_URL` and `IP_HASH_SECRET`. Type the values **without quotes**.
   - Build settings come from `netlify.toml`.
   - `DB_DRIVER` isn't needed there, because port 5432 is open from Netlify.
3. **Make it public.** New Netlify apps are visible only to your team until you switch this on.
4. **Push to deploy.** Every push to `main` redeploys. If you change environment variables, trigger a redeploy for them to apply.

### Turning on Trip Pass

**Polar.** Start with `POLAR_SERVER=sandbox`.

1. Create a one-time product "Trip Pass" at €2.99. Put its ID in `POLAR_PRODUCT_ID`.
2. Create an organization access token and put it in `POLAR_ACCESS_TOKEN`.
3. Add a webhook endpoint `https://<your-site>/api/webhooks/polar` for `order.paid` and `order.refunded`.
4. Copy the endpoint's secret into `POLAR_WEBHOOK_SECRET`.

**Anthropic.** Create an API key for `ANTHROPIC_API_KEY`. Billing is pay per use, so the account needs a little prepaid credit.

---

## How it works

### Money

All amounts are integers in the currency's smallest unit (cents, yen, fils). Floats never touch money.

Splits use largest-remainder allocation: each share is rounded down, then the leftover units go to the largest fractions. So `€10.00 / 3` becomes `3.34 + 3.33 + 3.33`. Two invariants are enforced in code and in tests:

```
sum(shares)   == expense total
sum(balances) == 0
```

### Currencies

- **One conversion per expense.** The total is converted to the group's currency once, then that converted amount is split. Converting each share separately would drift by a cent here and there.
- **Exact and item splits** in a foreign currency use the entered amounts as weights, so the converted shares still add up exactly.
- **Rates** are stored with 12 decimals, so weak currencies (IDR, VND) stay precise.
- **Decimals per currency** come from a fixed ISO 4217 table, not `Intl`. Browsers and Node disagree on a few (RSD, HUF), and the server and client must match.
- **BAM** isn't in the ECB feed, so it uses the fixed peg of 1 EUR = 1.95583 BAM.

### Balances

```
net[person] = paid − share
```

A settlement counts as a payment from one person to the other. Debts are simplified greedily: the largest debtor pays the largest creditor, then this repeats until everyone is at zero. That gives at most n−1 transfers.

### Identity and trust

There are no accounts. The group link `/g/<token>` (a 21-character random token) is the only key. Who you are in a group is a member id saved in the browser.

Anyone with the link can edit, as in Splitwise groups. Trust comes from visibility:
- every change is logged with who made it;
- deletes are soft and restorable;
- a member can't be archived while their balance isn't zero.

"Who made it" is the member the browser says it is (`actorId`). It is checked to belong to the group, but anyone with the link can pick any name, so the log shows intent, not proof. That is the trade-off of having no accounts.

If a link reaches the wrong people, **People → Make a new link** issues a new token and the old link stops working at once. **People → Delete group** removes the group and everything in it after the group's name is typed to confirm.

### Security

- **Content Security Policy** with a per-request nonce, set in `src/proxy.ts`. No inline scripts without a nonce.
- **`Referrer-Policy: no-referrer`**, because group links are secrets and must not leak to other sites.
- **Group pages are kept out of search engines:** `noindex` on `/g/*`, and robots.txt disallows them.
- **Zod validation** on every request body, with length, range and currency checks.
- **Rate limits** per IP for group creation, writes, FX lookups, scans and checkout.
  - Stored in Postgres, keyed by a salted hash. Raw IPs are never stored.
  - The client IP comes from the platform header (`x-nf-client-connection-ip` on Netlify, `x-real-ip` on Vercel). `X-Forwarded-For` is only read in development, because clients can set its first entry.
  - In production, writes fail if `IP_HASH_SECRET` is missing, so the salt can't silently be empty.
- **Polar webhooks** are signature-checked and idempotent. A repeated event changes nothing, and a refund removes exactly one pass.
- **Receipt photos** are resized in the browser, processed in memory, and never stored.
- **Scans** are reserved before the AI call and given back if it fails, so two people scanning at once can't exceed the limit.

### Stats

There are no analytics scripts or cookies. `scripts/stats.sql` has the queries for the numbers that matter:
- groups per week;
- people per group;
- expenses per group;
- groups still active after 7 days;
- passes bought.

Paste them into the Neon SQL editor.

---

## Project layout

```
src/
  app/
    api/            route handlers (see below)
    g/[token]/      the group app: home, add, edit, settle, people, activity, scan, pass
    new/            create a group
    terms/ privacy/ legal pages
  components/
    group/          group UI: forms, items editor, join picker, menu, CSV export
    landing/        hero demo, calculator comparison, currency marquee
  lib/              pure logic shared by server and browser: money, split, balances, validation
  server/           server-only: DB queries, rate limiting, FX, receipts, Polar, error handling
  db/               Drizzle schema and client (TCP or WebSocket driver)
  og/               link preview image rendering
  proxy.ts          CSP nonce and security headers
drizzle/            SQL migrations
scripts/            migrate, smoke test, icon generator, stats queries
```

### API

| Method | Route | |
|---|---|---|
| POST | `/api/groups` | Create a group, returns its token |
| GET | `/api/g/:token` | Group, members, expenses, balances |
| POST | `/api/g/:token/members` | Add a member |
| PATCH | `/api/g/:token/members/:id` | Rename or archive |
| POST | `/api/g/:token/expenses` | Add an expense or settlement |
| PATCH | `/api/g/:token/expenses/:id` | Edit |
| DELETE | `/api/g/:token/expenses/:id` | Soft delete |
| POST | `/api/g/:token/expenses/:id/restore` | Restore |
| GET | `/api/g/:token/activity` | Activity log |
| GET | `/api/fx?from=USD&to=EUR&date=YYYY-MM-DD` | Exchange rate |
| POST | `/api/g/:token/receipt` | Read a receipt (Trip Pass) |
| POST | `/api/g/:token/checkout` | Start a Polar checkout |
| POST | `/api/webhooks/polar` | Polar order events |

All responses are `no-store`. Errors come back as `{ "error": "..." }`, with a message a person can read.

---

## Troubleshooting

In development, the error message in the browser ends with a `[dev]` hint that names the actual problem. Production never shows internals.

| You see | Fix |
|---|---|
| `Database tables are missing` | Run `pnpm db:migrate`. |
| `Can't reach the database (ETIMEDOUT)` | Your network blocks port 5432. Add `DB_DRIVER="ws"` to `.env.local`. |
| `Database login failed` | Copy the connection string from Neon again, with **Show password** on. |
| `Can't reach Neon over WebSocket` | `DATABASE_URL` isn't a Neon string, or you're offline. |
| "Something went wrong" on Netlify | Open **Logs → Functions** in Netlify and read the error. |
| Link previews point to the wrong site | `APP_URL` doesn't match the real address. Fix it and redeploy. |
| `Slow down a little` (429) while testing | You hit a rate limit. Run `truncate rate_limits;` on the dev database. |

---

## Before launch

- [ ] Fill in the operator's legal name, address and email in `src/lib/site.ts`. They appear on /terms and /privacy.
- [ ] Have someone qualified review /terms and /privacy. They describe how the app actually works, but they aren't legal advice.
- [ ] Test Trip Pass end to end in Polar sandbox before switching to production.

---

## License

All rights reserved. This code is not licensed for reuse.
