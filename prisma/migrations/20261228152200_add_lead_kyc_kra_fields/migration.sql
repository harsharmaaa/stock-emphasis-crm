-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "kra" TEXT,
ADD COLUMN     "kraStatus" TEXT,
ADD COLUMN     "kycConsent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kycConsentAt" TIMESTAMP(3);
