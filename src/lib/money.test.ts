import { describe, expect, it } from "vitest";
import { convertMinor, currencyDecimals, formatMoney, invertRate, multiplyRates, normalizeRate, parseAmount, parseRate, toMajorString } from "./money";

describe("money", () => {
  it("knows currency decimals", () => {
    expect(currencyDecimals("EUR")).toBe(2);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("KWD")).toBe(3);
    expect(currencyDecimals("BAM")).toBe(2);
  });

  it("parses amounts in both European and English styles", () => {
    expect(parseAmount("12,50", "EUR")).toBe(1250);
    expect(parseAmount("12.5", "EUR")).toBe(1250);
    expect(parseAmount("1.234,56", "EUR")).toBe(123456);
    expect(parseAmount("1,234.56", "EUR")).toBe(123456);
    expect(parseAmount("1,200", "EUR")).toBe(120000);
    expect(parseAmount("3", "EUR")).toBe(300);
    expect(parseAmount(".5", "EUR")).toBe(50);
    expect(parseAmount("1 200", "EUR")).toBe(120000);
    expect(parseAmount("1200", "JPY")).toBe(1200);
    expect(parseAmount("1,200", "JPY")).toBe(1200);
  });

  it("rejects junk and too many decimals", () => {
    for (const s of ["", "abc", "-5", "1.2.3,4.5x", "12.5", "1e5"]) expect(parseAmount(s, s === "12.5" ? "JPY" : "EUR")).toBeNull();
    expect(parseAmount("12.3456", "EUR")).toBeNull();
    expect(parseAmount("99999999999999", "EUR")).toBeNull();
  });

  it("round-trips through the input format", () => {
    expect(toMajorString(1250, "EUR")).toBe("12.50");
    expect(toMajorString(5, "EUR")).toBe("0.05");
    expect(toMajorString(1200, "JPY")).toBe("1200");
    expect(toMajorString(1500, "KWD")).toBe("1.500");
  });

  it("formats with the currency's own decimals", () => {
    expect(formatMoney(1250, "EUR")).toBe("€12.50");
    expect(formatMoney(1200, "JPY")).toBe("¥1,200");
    expect(formatMoney(1000, "BAM")).toMatch(/^KM\s?10\.00$/);
  });

  it("converts JPY into EUR cents", () => {
    expect(convertMinor(1000, "JPY", "EUR", "0.0062")).toBe(620);
  });

  it("converts BAM to EUR at the peg", () => {
    const rate = invertRate("1.95583")!;
    expect(convertMinor(195583, "BAM", "EUR", rate)).toBe(100000);
    expect(convertMinor(1000, "EUR", "BAM", "1.95583")).toBe(1956);
  });

  it("rounds half up", () => {
    expect(convertMinor(1, "EUR", "USD", "1.5")).toBe(2);
    expect(convertMinor(1, "EUR", "USD", "1.49")).toBe(1);
  });

  it("validates rates", () => {
    expect(parseRate("0")).toBeNull();
    expect(parseRate("-1")).toBeNull();
    expect(parseRate("abc")).toBeNull();
    expect(normalizeRate(0.0000556)).toBe("0.0000556");
    expect(normalizeRate(117.59)).toBe("117.59");
    expect(multiplyRates("0.511291881196", "117.59")).toBe("60.122812309838");
  });
});
