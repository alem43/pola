import { describe, expect, it } from "vitest";
import { computeNet, simplifyDebts, type LedgerEntry } from "./balances";

const ids = ["a", "b", "c", "d"];
const total = (net: Record<string, number>) => Object.values(net).reduce((s, x) => s + x, 0);

describe("balances", () => {
  it("net sums to zero", () => {
    const entries: LedgerEntry[] = [
      { paidBy: "a", amountBaseMinor: 1000, shares: { a: 334, b: 333, c: 333 } },
      { paidBy: "b", amountBaseMinor: 600, shares: { b: 300, d: 300 } },
    ];
    const net = computeNet(ids, entries);
    expect(total(net)).toBe(0);
    expect(net).toEqual({ a: 666, b: -33, c: -333, d: -300 });
  });

  it("a settlement cancels a debt", () => {
    const net = computeNet(ids, [
      { paidBy: "a", amountBaseMinor: 1000, shares: { a: 500, b: 500 } },
      { paidBy: "b", amountBaseMinor: 500, shares: { a: 500 } },
    ]);
    expect(net).toEqual({ a: 0, b: 0, c: 0, d: 0 });
    expect(simplifyDebts(net, ids)).toEqual([]);
  });

  it("produces at most n-1 transfers that clear every balance", () => {
    for (let round = 0; round < 500; round++) {
      const n = 2 + Math.floor(Math.random() * 25);
      const members = Array.from({ length: n }, (_, i) => `m${i}`);
      const entries: LedgerEntry[] = Array.from({ length: 30 }, () => {
        const amount = 1 + Math.floor(Math.random() * 100000);
        const payer = members[Math.floor(Math.random() * n)];
        const part = members[Math.floor(Math.random() * n)];
        return { paidBy: payer, amountBaseMinor: amount, shares: { [part]: amount } };
      });
      const net = computeNet(members, entries);
      expect(total(net)).toBe(0);
      const transfers = simplifyDebts(net, members);
      expect(transfers.length).toBeLessThanOrEqual(n - 1);
      const after = { ...net };
      for (const t of transfers) {
        expect(t.amountMinor).toBeGreaterThan(0);
        after[t.from] += t.amountMinor;
        after[t.to] -= t.amountMinor;
      }
      expect(Object.values(after).every((v) => v === 0)).toBe(true);
    }
  });

  it("one member means no transfers", () => {
    expect(simplifyDebts(computeNet(["a"], [{ paidBy: "a", amountBaseMinor: 500, shares: { a: 500 } }]), ["a"])).toEqual([]);
  });
});
