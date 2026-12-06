-- Paid in full when the invoice left Draft (manual Draft -> Paid): its PDF has no QR slip.
ALTER TABLE "Invoice" ADD COLUMN "paidOnIssue" BOOLEAN NOT NULL DEFAULT false;
