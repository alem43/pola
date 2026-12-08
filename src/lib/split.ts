/**
 * Largest-remainder allocation. Each part gets floor(total * w / W); the units
 * left over go to the largest fractional remainders, ties broken by position.
 * Always returns parts that sum exactly to `total`.
 */
export function allocate(total: number, weights: readonly (number | bigint)[]): number[] {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error("allocate: bad total");
  const w = weights.map((x) => BigInt(x));
  if (w.some((x) => x < 0n)) throw new Error("allocate: negative weight");
  const sum = w.reduce((a, b) => a + b, 0n);
  if (sum === 0n) throw new Error("allocate: zero weight sum");

  const t = BigInt(total);
  const base = w.map((x) => (t * x) / sum);
  const rem = w.map((x, i) => ({ i, r: (t * x) % sum }));
  let left = Number(t - base.reduce((a, b) => a + b, 0n));
  rem.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (let k = 0; left > 0; k++, left--) base[rem[k].i] += 1n;
  return base.map(Number);
}

export function splitEqual(total: number, n: number): number[] {
  return allocate(total, Array(n).fill(1));
}

/** Weights like "1", "1.5", "0.25" -> integers scaled by 100. */
export function parseWeight(w: string): bigint | null {
  const m = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(w.trim());
  if (!m) return null;
  return BigInt(m[1]) * 100n + BigInt((m[2] ?? "").padEnd(2, "0"));
}

export type ItemInput = { name: string; qty: number; priceMinor: number; memberIds: string[] };

export type SplitInput =
  | { mode: "equal"; memberIds: string[] }
  | { mode: "exact"; amounts: { memberId: string; amountMinor: number }[] }
  | { mode: "shares"; weights: { memberId: string; weight: string }[] }
  | { mode: "items"; items: ItemInput[]; extrasMinor: number };

export type ShareRow = { memberId: string; shareMinor: number; shareBaseMinor: number; weight: string | null };

export type SplitResult = { ok: true; shares: ShareRow[] } | { ok: false; error: string };

type Ctx = {
  amountMinor: number;
  amountBaseMinor: number;
  /** Sort position of each member; also the set of members allowed in the split. */
  order: ReadonlyMap<string, number>;
};

function byOrder(ids: Iterable<string>, order: ReadonlyMap<string, number>): string[] {
  return [...new Set(ids)].sort((a, b) => order.get(a)! - order.get(b)!);
}

function unknownMember(ids: Iterable<string>, order: ReadonlyMap<string, number>): boolean {
  for (const id of ids) if (!order.has(id)) return true;
  return false;
}

/**
 * Turns a split description into per-member shares in both the expense
 * currency and the group base currency. The base amount is split directly
 * (never share-by-share conversion), so both columns always sum exactly.
 */
export function computeSplit(split: SplitInput, ctx: Ctx): SplitResult {
  const { amountMinor, amountBaseMinor, order } = ctx;

  switch (split.mode) {
    case "equal": {
      if (unknownMember(split.memberIds, order)) return { ok: false, error: "Unknown member in split" };
      const ids = byOrder(split.memberIds, order);
      if (ids.length === 0) return { ok: false, error: "Pick at least one person" };
      const orig = splitEqual(amountMinor, ids.length);
      const base = splitEqual(amountBaseMinor, ids.length);
      return { ok: true, shares: ids.map((memberId, i) => ({ memberId, shareMinor: orig[i], shareBaseMinor: base[i], weight: null })) };
    }

    case "shares": {
      const ids = split.weights.map((w) => w.memberId);
      if (unknownMember(ids, order)) return { ok: false, error: "Unknown member in split" };
      if (new Set(ids).size !== ids.length) return { ok: false, error: "Duplicate member in split" };
      const parsed = split.weights.map((w) => ({ ...w, scaled: parseWeight(w.weight) }));
      if (parsed.some((p) => p.scaled === null || p.scaled > 100_000n)) return { ok: false, error: "Shares must be numbers up to 1000" };
      const active = parsed.filter((p) => p.scaled! > 0n).sort((a, b) => order.get(a.memberId)! - order.get(b.memberId)!);
      if (active.length === 0) return { ok: false, error: "Give at least one person a share" };
      const weights = active.map((p) => p.scaled!);
      const orig = allocate(amountMinor, weights);
      const base = allocate(amountBaseMinor, weights);
      return {
        ok: true,
        shares: active.map((p, i) => ({
          memberId: p.memberId,
          shareMinor: orig[i],
          shareBaseMinor: base[i],
          weight: (Number(p.scaled) / 100).toString(),
        })),
      };
    }

    case "exact": {
      const ids = split.amounts.map((a) => a.memberId);
      if (unknownMember(ids, order)) return { ok: false, error: "Unknown member in split" };
      if (new Set(ids).size !== ids.length) return { ok: false, error: "Duplicate member in split" };
      if (split.amounts.some((a) => !Number.isSafeInteger(a.amountMinor) || a.amountMinor < 0)) return { ok: false, error: "Amounts can't be negative" };
      const sum = split.amounts.reduce((s, a) => s + a.amountMinor, 0);
      if (sum !== amountMinor) return { ok: false, error: "Amounts don't add up to the total" };
      const active = split.amounts.filter((a) => a.amountMinor > 0).sort((a, b) => order.get(a.memberId)! - order.get(b.memberId)!);
      if (active.length === 0) return { ok: false, error: "Assign the amount to someone" };
      const base = allocate(amountBaseMinor, active.map((a) => a.amountMinor));
      return { ok: true, shares: active.map((a, i) => ({ memberId: a.memberId, shareMinor: a.amountMinor, shareBaseMinor: base[i], weight: null })) };
    }

    case "items": {
      if (split.items.length === 0) return { ok: false, error: "Add at least one item" };
      if (!Number.isSafeInteger(split.extrasMinor) || split.extrasMinor < 0) return { ok: false, error: "Extras can't be negative" };
      const subtotal = new Map<string, number>();
      let itemsSum = 0;
      for (const item of split.items) {
        if (!Number.isSafeInteger(item.priceMinor) || item.priceMinor < 0) return { ok: false, error: "Item prices can't be negative" };
        if (unknownMember(item.memberIds, order)) return { ok: false, error: "Unknown member in split" };
        const ids = byOrder(item.memberIds, order);
        if (ids.length === 0) return { ok: false, error: `Nobody picked "${item.name}"` };
        splitEqual(item.priceMinor, ids.length).forEach((part, i) => subtotal.set(ids[i], (subtotal.get(ids[i]) ?? 0) + part));
        itemsSum += item.priceMinor;
      }
      if (itemsSum + split.extrasMinor !== amountMinor) return { ok: false, error: "Items plus extras don't match the total" };

      const ids = byOrder(subtotal.keys(), order);
      const subs = ids.map((id) => subtotal.get(id)!);
      const extras = split.extrasMinor === 0
        ? ids.map(() => 0)
        : subs.some((s) => s > 0) ? allocate(split.extrasMinor, subs) : splitEqual(split.extrasMinor, ids.length);
      const totals = subs.map((s, i) => s + extras[i]);
      const base = totals.some((t) => t > 0) ? allocate(amountBaseMinor, totals) : splitEqual(amountBaseMinor, ids.length);
      return { ok: true, shares: ids.map((memberId, i) => ({ memberId, shareMinor: totals[i], shareBaseMinor: base[i], weight: null })) };
    }
  }
}
