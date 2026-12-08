import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { normalizeReceipt } = await import("./receipt");

describe("normalizeReceipt", () => {
  it("converts to minor units in the receipt currency", () => {
    const r = normalizeReceipt({
      currency: "km", merchant: " Ćevabdžinica Željo ",
      items: [{ name: "Ćevapi 10", qty: 2, price: 24 }, { name: "Coca-Cola", price: 3.5 }],
      tax: 0, total: 27.5,
    }, "EUR");
    expect(r.currency).toBe("BAM");
    expect(r.merchant).toBe("Ćevabdžinica Željo");
    expect(r.items).toEqual([{ name: "Ćevapi 10", qty: 2, priceMinor: 2400 }, { name: "Coca-Cola", qty: 1, priceMinor: 350 }]);
    expect(r.totalMinor).toBe(2750);
  });

  it("folds negative lines into the previous item", () => {
    const r = normalizeReceipt({ items: [{ name: "Wine", price: 20 }, { name: "Discount", price: -5 }] }, "EUR");
    expect(r.items).toEqual([{ name: "Wine", qty: 1, priceMinor: 1500 }]);
  });

  it("falls back to the group currency and respects JPY decimals", () => {
    const r = normalizeReceipt({ currency: "???", items: [{ name: "Ramen", price: 980 }] }, "JPY");
    expect(r.currency).toBe("JPY");
    expect(r.items[0].priceMinor).toBe(980);
  });

  it("rejects malformed output", () => {
    expect(() => normalizeReceipt({ items: "nope" }, "EUR")).toThrow();
  });
});
