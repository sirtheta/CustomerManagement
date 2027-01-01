import { describe, it, expect } from "vitest";
import { formatCurrency, formatDate, formatUnitPrice } from "@/lib/utils";

describe("formatCurrency", () => {
  it("formats a CHF amount with currency symbol and two decimal places", () => {
    const result = formatCurrency(1234.56);
    expect(result).toContain("CHF");
    expect(result).toContain("1");
    expect(result).toContain("234.56");
  });

  it("formats zero as CHF 0.00", () => {
    const result = formatCurrency(0);
    expect(result).toContain("CHF");
    expect(result).toContain("0.00");
  });

  it("formats string input correctly", () => {
    const result = formatCurrency("99.9");
    expect(result).toContain("99.90");
  });

  it("puts the minus sign in front of the currency", () => {
    expect(formatCurrency(-1000)).toBe(`-${formatCurrency(1000)}`);
    expect(formatCurrency("-12.5")).toMatch(/^-CHF\s12\.50$/);
  });

  it("does not print a minus for zero or negative zero", () => {
    expect(formatCurrency(-0)).toBe(formatCurrency(0));
    expect(formatCurrency(-0.001)).toBe(formatCurrency(0));
  });

  it("uses the provided locale", () => {
    const result = formatCurrency(100, "de-CH");
    expect(result).toContain("100");
  });
});

describe("formatUnitPrice", () => {
  it("keeps two decimals for ordinary prices", () => {
    expect(formatUnitPrice(85.5)).toBe(formatCurrency(85.5));
    expect(formatUnitPrice(0)).toBe(formatCurrency(0));
  });

  it("shows up to five decimals when the price has them", () => {
    expect(formatUnitPrice(0.27025)).toMatch(/^CHF\s0\.27025$/);
    expect(formatUnitPrice(16.215)).toMatch(/^CHF\s16\.215$/);
    expect(formatUnitPrice(1 / 3)).toMatch(/^CHF\s0\.33333$/);
  });
});

describe("formatDate", () => {
  it("formats a date in de-CH locale (dd.mm.yyyy)", () => {
    const result = formatDate(new Date("2025-06-15"));
    expect(result).toBe("15.06.2025");
  });

  it("accepts string input", () => {
    const result = formatDate("2025-01-01");
    expect(result).toBe("01.01.2025");
  });
});
