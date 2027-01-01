import { describe, it, expect } from "vitest";
import { Prisma } from "@prisma/client";
import { buildQrBillData } from "@/lib/pdf/qrbill-helpers";

const validCompany = {
  companyName: "Test Company AG",
  companyHolderName: "John Doe",
  companyStreet: "Bahnhofstrasse", companyHouseNumber: "1",
  companyZip: "8000",
  companyCity: "Zürich",
  companyIBAN: "CH9300762011623852957",
  companyEmail: "info@testcompany.ch",
  companyPhone: "+41 44 123 45 67",
  useHolderNameOnQR: false,
};

const validCustomer = {
  company: "Client AG",
  contactPerson: "Test Person",
  contactInsteadOfCompany: false,
  street: "Seestrasse", houseNumber: "100",
  zipCode: "8002",
  city: "Zürich",
};

const validInvoice = {
  documentNumber: "I-2506001",
  totalAmount: 1250.9,
};

describe("QRBill data preparation", () => {
  it("passes street, building number and country as separate structured fields", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: { ...validCompany, companyCountry: "LI" },
      customer: { ...validCustomer, country: "DE" },
    });

    expect(data!.creditor).toMatchObject({
      address: "Bahnhofstrasse",
      buildingNumber: "1",
      country: "LI",
    });
    expect(data!.debtor).toMatchObject({
      address: "Seestrasse",
      buildingNumber: "100",
      country: "DE",
    });
  });

  it("omits the building number and defaults the country to CH when missing", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: { ...validCompany, companyHouseNumber: null, companyCountry: null },
      customer: { ...validCustomer, houseNumber: "  ", country: undefined },
    });

    expect(data!.creditor).not.toHaveProperty("buildingNumber");
    expect(data!.creditor.country).toBe("CH");
    expect(data!.debtor).not.toHaveProperty("buildingNumber");
    expect(data!.debtor.country).toBe("CH");
  });

  // Equivalent: CreateQRBill_WithValidData_ShouldGenerateCorrectBill
  it("should generate correct bill data with valid input", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: validCompany,
      customer: validCustomer,
    });

    expect(data).not.toBeNull();
    expect(data!.currency).toBe("CHF");
    expect(data!.amount).toBe(1250.9);
    expect(data!.creditor.account).toBe(validCompany.companyIBAN);
    expect(data!.creditor.name).toBe(validCompany.companyName);
    expect(data!.creditor.country).toBe("CH");

    expect(data!.debtor.name).toBe(validCustomer.company);
    expect(data!.debtor.address).toBe(validCustomer.street);
    expect(data!.debtor.zip).toBe(validCustomer.zipCode);
    expect(data!.debtor.country).toBe("CH");

    expect(data!.message).toBe(validInvoice.documentNumber);
  });

  // Equivalent: CreateQRBill_WithoutCompanyName_ShouldUseContactPerson
  it("uses the billing address as debtor when set", () => {
    const data = buildQrBillData({
      invoice: { documentNumber: "I-1", totalAmount: 100 },
      company: {
        companyIBAN: "CH93 0076 2011 6238 5295 7",
        companyName: "Firma",
        companyStreet: "Weg",
        companyHouseNumber: "1",
        companyZip: "8000",
        companyCity: "Zürich",
        companyCountry: "CH",
      },
      customer: {
        contactInsteadOfCompany: false,
        company: "Muster AG",
        contactPerson: "Anna",
        street: "Hauptstrasse",
        houseNumber: "5",
        zipCode: "8001",
        city: "Zürich",
        country: "CH",
        billingName: "Muster AG, Buchhaltung",
        billingStreet: "Postfach",
        billingZipCode: "3000",
        billingCity: "Bern",
        billingCountry: "CH",
      },
    });
    expect(data?.debtor).toEqual({
      name: "Muster AG, Buchhaltung",
      address: "Postfach",
      zip: "3000",
      city: "Bern",
      country: "CH",
    });
  });

  it("should use contact person as debtor when company is null", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: validCompany,
      customer: { ...validCustomer, company: null },
    });
    expect(data!.debtor.name).toBe(validCustomer.contactPerson);
  });

  // Equivalent: CreateQRBill_WithContactInsteadOfCompany_ShouldUseContactPerson
  it("should use contact person as debtor when contactInsteadOfCompany is true", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: validCompany,
      customer: { ...validCustomer, contactInsteadOfCompany: true },
    });
    expect(data!.debtor.name).toBe(validCustomer.contactPerson);
  });

  it("should use holder name as creditor when useHolderNameOnQR is true", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: { ...validCompany, useHolderNameOnQR: true },
      customer: validCustomer,
    });
    expect(data!.creditor.name).toBe(validCompany.companyHolderName);
  });

  it("should return null when no IBAN is configured", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: { ...validCompany, companyIBAN: null },
      customer: validCustomer,
    });
    expect(data).toBeNull();
  });

  it("should strip spaces from IBAN", () => {
    const data = buildQrBillData({
      invoice: validInvoice,
      company: { ...validCompany, companyIBAN: "CH93 0076 2011 6238 5295 7" },
      customer: validCustomer,
    });
    expect(data!.creditor.account).toBe("CH9300762011623852957");
  });

  // Smoke test: full PDF generation must produce a non-empty buffer
  it("should produce a non-empty PDF buffer", async () => {
    const { generateInvoicePdf } = await import("@/lib/pdf/invoice-pdf");

    const buffer = await generateInvoicePdf(
      {
        id: 1,
        customerId: 1,
        documentNumber: validInvoice.documentNumber,
        topic: "Hosting 2027",
        vatNumber: null,
        serviceFrom: null,
        serviceTo: null,
        vatLines: [],
        date: new Date(),
        dueDate: new Date(Date.now() + 30 * 86_400_000),
        version: 1,
        state: "Draft",
        paidDate: null,
        paidOnIssue: false,
        totalAmount: 1250.9 as unknown as import("@prisma/client").Prisma.Decimal,
        discountPercent: 0 as unknown as import("@prisma/client").Prisma.Decimal,
        customUserText: null,
        creditNoteForId: null,
        sourceQuoteId: null,
        senderProfileId: null,
        customer: {
          customerId: 1,
          company: validCustomer.company,
          title: null,
          contactPerson: validCustomer.contactPerson,
          salutationKind: null,
          salutationText: null,
          street: validCustomer.street,
          houseNumber: validCustomer.houseNumber,
          country: "CH",
          zipCode: validCustomer.zipCode,
          city: validCustomer.city,
          email: "jane@clientag.ch",
          phone: null,
          contactInsteadOfCompany: false,
          archivedAt: null,
          customerNumber: null,
          uid: null,
          billingName: null,
          billingStreet: null,
          billingHouseNumber: null,
          billingZipCode: null,
          billingCity: null,
          billingCountry: null,
          billingEmail: null,
          paymentTermDays: null,
        },
        items: [],
      },
      {
        applicationSettingsId: 1,
        numberFormat: "de-CH",
        defaultPaymentTermDays: 30,
        defaultQuoteValidityDays: 30,
        invoiceNumberPrefix: "I-",
        quoteNumberPrefix: "Q-",
        useHolderNameOnQR: false,
        smtpHost: null,
        smtpPort: null,
        smtpUser: null,
        smtpPassword: null,
        smtpFromName: null,
        smtpFromAddress: null,
        emailSubjectTemplate: null,
        emailBodyTemplate: null,
        reminderCooldownDays: 14,
        reminderFeeLevel2Rappen: 0,
        reminderFeeLevel3Rappen: 0,
        reminderFeeLevel4Rappen: 0,
        reminderInterestPercent: new Prisma.Decimal(0),
        notifyOverdueEnabled: false,
        notifyPendingEnabled: false,
        notifyEmailAddress: null,
        notifyTelegramBotToken: null,
        notifyTelegramChatId: null,
        notifyRepeatIntervalDays: null,
        moduleTasks: true,
        moduleSubscriptions: true,
        moduleQuotes: true,
        moduleReminders: true,
        moduleBankImport: true,
        moduleAccounting: true,
        moduleAnalytics: true,
        moduleTimeTracking: true,
        roundTotalTo5Rappen: false,
        vatEnabled: false,
        pdfTheme: null,
        companyInformationId: 1,
        companyInfo: {
          companyInformationId: 1,
          companyName: validCompany.companyName,
          companyHolderName: validCompany.companyHolderName,
          companyStreet: validCompany.companyStreet,
          companyHouseNumber: validCompany.companyHouseNumber,
          companyCountry: "CH",
          companyZip: validCompany.companyZip,
          companyCity: validCompany.companyCity,
          companyEmail: validCompany.companyEmail,
          companyPhone: validCompany.companyPhone,
          companyIBAN: validCompany.companyIBAN,
          companyLogo: null,
          vatNumber: null,
        },
      }
    );

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(0);
  }, 15_000);
});
