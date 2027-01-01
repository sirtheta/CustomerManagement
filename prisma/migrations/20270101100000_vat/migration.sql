-- VAT (effective method): additive only. Written by hand because Prisma would rebuild the tables
-- that get a required column with a default.
ALTER TABLE "ApplicationSettings" ADD COLUMN "vatEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyInformation" ADD COLUMN "vatNumber" TEXT;

ALTER TABLE "Service" ADD COLUMN "vatCode" TEXT NOT NULL DEFAULT 'Normal';
ALTER TABLE "TemplateItem" ADD COLUMN "vatCode" TEXT NOT NULL DEFAULT 'Normal';

ALTER TABLE "Item" ADD COLUMN "vatCode" TEXT;
ALTER TABLE "Item" ADD COLUMN "vatPercent" DECIMAL;

ALTER TABLE "Invoice" ADD COLUMN "vatNumber" TEXT;
ALTER TABLE "Invoice" ADD COLUMN "serviceFrom" DATETIME;
ALTER TABLE "Invoice" ADD COLUMN "serviceTo" DATETIME;

ALTER TABLE "Quote" ADD COLUMN "vatNumber" TEXT;
ALTER TABLE "Quote" ADD COLUMN "serviceFrom" DATETIME;
ALTER TABLE "Quote" ADD COLUMN "serviceTo" DATETIME;

ALTER TABLE "Expense" ADD COLUMN "vatCode" TEXT;
ALTER TABLE "Expense" ADD COLUMN "vatPercent" DECIMAL;
ALTER TABLE "Expense" ADD COLUMN "vatAmount" DECIMAL;

-- CreateTable
CREATE TABLE "DocumentVatLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "invoiceId" INTEGER,
    "quoteId" INTEGER,
    "vatCode" TEXT NOT NULL,
    "vatPercent" DECIMAL NOT NULL,
    "netAmount" DECIMAL NOT NULL,
    "vatAmount" DECIMAL NOT NULL,
    CONSTRAINT "DocumentVatLine_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DocumentVatLine_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVatLine_invoiceId_vatCode_key" ON "DocumentVatLine"("invoiceId", "vatCode");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVatLine_quoteId_vatCode_key" ON "DocumentVatLine"("quoteId", "vatCode");
