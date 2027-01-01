import { describe, it, expect } from "vitest";
import { parseVatNumber, vatBlocker } from "@/lib/vat-settings";

describe("vatBlocker", () => {
  it("allows a stored valid number only", () => {
    expect(vatBlocker({ vatNumber: "CHE-123.456.788" })).toBeNull();
    for (const company of [null, undefined, {}, { vatNumber: null }, { vatNumber: "" }, { vatNumber: "CHE-123.456.789" }]) {
      expect(vatBlocker(company)).toBe("Zuerst eine gültige MWST-Nummer eintragen und speichern.");
    }
  });
});

describe("parseVatNumber", () => {
  it.each(["CHE-123.456.788", " che123456788 ", "CHE-123.456.788 MWST"])("normalises %s", (input) => {
    expect(parseVatNumber(input, true)).toEqual({ vatNumber: "CHE-123.456.788" });
  });

  it("refuses a wrong check digit or format", () => {
    expect(parseVatNumber("CHE-123.456.789", false)).toHaveProperty("error");
    expect(parseVatNumber("123", false)).toHaveProperty("error");
  });

  it("can only be emptied while VAT is off", () => {
    expect(parseVatNumber(" ", false)).toEqual({ vatNumber: null });
    expect(parseVatNumber("", true)).toHaveProperty("error");
  });
});
