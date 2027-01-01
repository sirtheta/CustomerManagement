import { describe, it, expect } from "vitest";
import { vatPercentOn, vatRatesOn } from "@/lib/vat";

describe("vatPercentOn", () => {
  it.each([
    ["Normal", "2027-01-01", 8.1],
    ["Reduced", "2027-01-01", 2.6],
    ["Lodging", "2027-01-01", 3.8],
    ["Normal", "2024-01-01", 8.1],
    ["Normal", "2023-12-31", 7.7],
    ["Reduced", "2023-12-31", 2.5],
    ["Lodging", "2023-12-31", 3.7],
    ["ZeroRated", "2027-01-01", 0],
    ["Exempt", "2027-01-01", 0],
  ] as const)("%s on %s is %f", (code, day, percent) => {
    expect(vatPercentOn(code, day)).toBe(percent);
  });

  it("knows no lodging rate after its statutory end", () => {
    expect(vatPercentOn("Lodging", "2027-12-31")).toBe(3.8);
    expect(vatPercentOn("Lodging", "2028-01-01")).toBeNull();
    expect(vatRatesOn("2028-01-01")).toEqual({ Normal: 8.1, Reduced: 2.6, ZeroRated: 0, Exempt: 0 });
  });

  it("knows no rates before 2018", () => {
    expect(vatPercentOn("Normal", "2017-12-31")).toBeNull();
  });

  it("uses the Swiss calendar day, not the UTC day", () => {
    // Local midnight of 1 January 2024 in Zurich is still 31 December in UTC.
    expect(vatPercentOn("Normal", new Date("2023-12-31T23:00:00.000Z"))).toBe(8.1);
    expect(vatPercentOn("Normal", new Date("2023-12-31T00:00:00.000Z"))).toBe(7.7);
  });
});
