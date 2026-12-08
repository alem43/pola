import { describe, expect, it } from "vitest";
import { allocate, computeSplit, splitEqual, type SplitInput } from "./split";

const order = new Map([["a", 0], ["b", 1], ["c", 2], ["d", 3]]);
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const run = (split: SplitInput, amountMinor: number, amountBaseMinor = amountMinor) =>
  computeSplit(split, { amountMinor, amountBaseMinor, order });

describe("allocate", () => {
  it("10.00 / 3 -> 3.34, 3.33, 3.33", () => {
    expect(splitEqual(1000, 3)).toEqual([334, 333, 333]);
  });
  it("0.01 / 3 -> 0.01, 0, 0", () => {
    expect(splitEqual(1, 3)).toEqual([1, 0, 0]);
  });
  it("gives leftovers to the largest fractional parts", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(10, [2, 1])).toEqual([7, 3]);
    expect(allocate(1, [1, 3])).toEqual([0, 1]);
  });
  it("always sums to the total", () => {
    for (let i = 0; i < 2000; i++) {
      const total = Math.floor(Math.random() * 1e9);
      const w = Array.from({ length: 1 + Math.floor(Math.random() * 20) }, () => Math.floor(Math.random() * 1000) + 1);
      expect(sum(allocate(total, w))).toBe(total);
    }
  });
  it("handles very large amounts without precision loss", () => {
    const total = 999_999_999_999;
    expect(sum(splitEqual(total, 7))).toBe(total);
  });
  it("rejects zero weights", () => {
    expect(() => allocate(10, [0, 0])).toThrow();
  });
});

describe("computeSplit", () => {
  it("equal split orders by sort_order, not input order", () => {
    const r = run({ mode: "equal", memberIds: ["c", "a", "b"] }, 1000);
    expect(r.ok && r.shares.map((s) => [s.memberId, s.shareBaseMinor])).toEqual([["a", 334], ["b", 333], ["c", 333]]);
  });

  it("equal split in a foreign currency splits the converted total", () => {
    const r = run({ mode: "equal", memberIds: ["a", "b", "c"] }, 1000, 620);
    expect(r.ok && sum(r.shares.map((s) => s.shareBaseMinor))).toBe(620);
    expect(r.ok && sum(r.shares.map((s) => s.shareMinor))).toBe(1000);
  });

  it("shares split uses weights", () => {
    const r = run({ mode: "shares", weights: [{ memberId: "a", weight: "2" }, { memberId: "b", weight: "1" }, { memberId: "c", weight: "0" }] }, 900);
    expect(r.ok && r.shares.map((s) => s.shareBaseMinor)).toEqual([600, 300]);
  });

  it("shares split accepts decimal weights", () => {
    const r = run({ mode: "shares", weights: [{ memberId: "a", weight: "1.5" }, { memberId: "b", weight: "1" }] }, 1000);
    expect(r.ok && r.shares.map((s) => s.shareBaseMinor)).toEqual([600, 400]);
  });

  it("exact split rejects a mismatched sum", () => {
    expect(run({ mode: "exact", amounts: [{ memberId: "a", amountMinor: 500 }, { memberId: "b", amountMinor: 400 }] }, 1000).ok).toBe(false);
  });

  it("exact split in a foreign currency keeps both sums exact", () => {
    const r = run({ mode: "exact", amounts: [{ memberId: "a", amountMinor: 333 }, { memberId: "b", amountMinor: 333 }, { memberId: "c", amountMinor: 334 }] }, 1000, 511);
    expect(r.ok && sum(r.shares.map((s) => s.shareBaseMinor))).toBe(511);
    expect(r.ok && r.shares.map((s) => s.shareMinor)).toEqual([333, 333, 334]);
  });

  it("exact split drops people with zero", () => {
    const r = run({ mode: "exact", amounts: [{ memberId: "a", amountMinor: 1000 }, { memberId: "b", amountMinor: 0 }] }, 1000);
    expect(r.ok && r.shares.map((s) => s.memberId)).toEqual(["a"]);
  });

  it("items split shares items, then extras by subtotal", () => {
    const r = run({
      mode: "items",
      items: [
        { name: "Pizza", qty: 1, priceMinor: 1200, memberIds: ["a"] },
        { name: "Pasta", qty: 1, priceMinor: 800, memberIds: ["b"] },
        { name: "Wine", qty: 1, priceMinor: 2000, memberIds: ["a", "b"] },
      ],
      extrasMinor: 400,
    }, 4400);
    // a: 1200 + 1000 = 2200, b: 800 + 1000 = 1800; extras 400 split 2200:1800 -> 220:180
    expect(r.ok && r.shares.map((s) => [s.memberId, s.shareMinor])).toEqual([["a", 2420], ["b", 1980]]);
  });

  it("items split blocks unassigned items", () => {
    const r = run({ mode: "items", items: [{ name: "Soup", qty: 1, priceMinor: 500, memberIds: [] }], extrasMinor: 0 }, 500);
    expect(r.ok).toBe(false);
  });

  it("items split checks the receipt total", () => {
    const r = run({ mode: "items", items: [{ name: "Soup", qty: 1, priceMinor: 500, memberIds: ["a"] }], extrasMinor: 100 }, 500);
    expect(r.ok).toBe(false);
  });

  it("rejects members outside the group", () => {
    expect(run({ mode: "equal", memberIds: ["a", "zzz"] }, 100).ok).toBe(false);
  });

  it("single-member group works", () => {
    const r = run({ mode: "equal", memberIds: ["a"] }, 1234);
    expect(r.ok && r.shares).toEqual([{ memberId: "a", shareMinor: 1234, shareBaseMinor: 1234, weight: null }]);
  });
});
