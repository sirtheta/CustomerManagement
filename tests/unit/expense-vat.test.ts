import { describe, it, expect } from "vitest";
import { changeInputVat, inputVatChoice, parseExpenseVat, type InputVatFields } from "@/lib/expense-vat";

const parse = (fields: Record<string, string>, amountRappen = 54050, date = "2027-01-15", vatEnabled = true) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return parseExpenseVat(fd, amountRappen, date, vatEnabled);
};

describe("parseExpenseVat", () => {
  it("keeps not recorded and deliberately none apart", () => {
    expect(parse({ vatCode: "" })).toEqual({ data: { vatCode: null, vatPercent: null, vatAmount: null } });
    expect(parse({ vatCode: "none" })).toEqual({ data: { vatCode: null, vatPercent: null, vatAmount: 0 } });
  });

  it("takes the rate from code and date", () => {
    expect(parse({ vatCode: "Normal", vatAmount: "40.50" })).toEqual({ data: { vatCode: "Normal", vatPercent: 8.1, vatAmount: 40.5 } });
    expect(parse({ vatCode: "Normal", vatAmount: "7.70" }, 10770, "2023-12-31")).toMatchObject({ data: { vatPercent: 7.7 } });
  });

  it("accepts import tax far above the normal rate", () => {
    expect(parse({ vatCode: "Normal", vatAmount: "50" }, 6500)).toMatchObject({ data: { vatAmount: 50 } });
  });

  it.each(["-1", "", "abc", "540.51"])("refuses %j", (vatAmount) => {
    expect(parse({ vatCode: "Normal", vatAmount })).toHaveProperty("fieldErrors.vatAmount");
  });

  it("refuses codes without input tax and days without a rate", () => {
    expect(parse({ vatCode: "Exempt", vatAmount: "0" })).toHaveProperty("fieldErrors.vatCode");
    expect(parse({ vatCode: "Lodging", vatAmount: "1" }, 54050, "2028-01-01")).toHaveProperty("fieldErrors.vatCode");
  });

  it("keeps stored values while VAT is off or the form has no such field", () => {
    expect(parse({ vatCode: "Normal", vatAmount: "1" }, 54050, "2027-01-15", false)).toEqual({ keep: true });
    expect(parse({})).toEqual({ keep: true });
  });
});

describe("suggestion in the form", () => {
  const start: InputVatFields = { choice: "Normal", amount: "540.50", date: "2027-01-15", vatAmount: "39.00" };

  it("opens a stored expense as it is", () => {
    expect(inputVatChoice({ vatCode: "Reduced", vatAmount: 1 })).toBe("Reduced");
    expect(inputVatChoice({ vatCode: null, vatAmount: 0 })).toBe("none");
    expect(inputVatChoice({ vatCode: null, vatAmount: null })).toBe("");
  });

  it("is made for a new amount, code or rate", () => {
    expect(changeInputVat({ ...start, choice: "" }, { choice: "Normal" }).vatAmount).toBe("40.50");
    expect(changeInputVat(start, { amount: "1'081,00" }).vatAmount).toBe("81.00");
    expect(changeInputVat(start, { date: "2023-12-31" }).vatAmount).toBe("38.64");
  });

  it("leaves a typed amount alone otherwise", () => {
    expect(changeInputVat(start, { date: "2027-02-01" }).vatAmount).toBe("39.00");
    expect(changeInputVat(start, { vatAmount: "38" }).vatAmount).toBe("38");
  });

  it("is empty without a usable amount or rate", () => {
    expect(changeInputVat(start, { amount: "" }).vatAmount).toBe("");
    expect(changeInputVat(start, { choice: "none" }).vatAmount).toBe("");
    expect(changeInputVat({ ...start, choice: "Lodging" }, { date: "2028-01-01" }).vatAmount).toBe("");
  });
});
