-- CreateEnum
CREATE TYPE "OrganizationPlan" AS ENUM ('STARTER', 'GROWTH', 'ENTERPRISE');

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "plan" "OrganizationPlan" NOT NULL DEFAULT 'STARTER',
ADD COLUMN     "trialEndsAt" TIMESTAMP(3);


-- Organizations that existed before plans keep working: they start on Growth, not the free tier.
UPDATE "organizations" SET "plan" = 'GROWTH';
