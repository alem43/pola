export type LedgerEntry = {
  paidBy: string;
  amountBaseMinor: number;
  shares: Record<string, number>;
};

export type Transfer = { from: string; to: string; amountMinor: number };

/** net = paid - owed, per member. Positive means the group owes them. */
export function computeNet(memberIds: readonly string[], entries: readonly LedgerEntry[]): Record<string, number> {
  const net: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const e of entries) {
    net[e.paidBy] = (net[e.paidBy] ?? 0) + e.amountBaseMinor;
    for (const [id, share] of Object.entries(e.shares)) net[id] = (net[id] ?? 0) - share;
  }
  return net;
}

/**
 * Greedy settlement: repeatedly match the largest creditor with the largest
 * debtor. Produces at most n-1 transfers. Ties fall back to member order so the
 * suggestion doesn't reshuffle between page loads.
 */
export function simplifyDebts(net: Record<string, number>, order: readonly string[]): Transfer[] {
  const pos = new Map(order.map((id, i) => [id, i]));
  const rank = (id: string) => pos.get(id) ?? Number.MAX_SAFE_INTEGER;
  const creditors = Object.entries(net).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debtors = Object.entries(net).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const cmp = (a: { id: string; v: number }, b: { id: string; v: number }) => b.v - a.v || rank(a.id) - rank(b.id);

  const out: Transfer[] = [];
  while (creditors.length && debtors.length) {
    creditors.sort(cmp);
    debtors.sort(cmp);
    const c = creditors[0];
    const d = debtors[0];
    const x = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amountMinor: x });
    c.v -= x;
    d.v -= x;
    if (c.v === 0) creditors.shift();
    if (d.v === 0) debtors.shift();
  }
  return out;
}
