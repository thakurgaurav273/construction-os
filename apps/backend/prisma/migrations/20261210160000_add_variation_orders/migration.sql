-- CreateEnum
CREATE TYPE "VariationKind" AS ENUM ('NEW_ITEM', 'QUANTITY_CHANGE');

-- CreateEnum
CREATE TYPE "VariationRateBasis" AS ENUM ('DSR', 'MARKET_RATE', 'AGREED');

-- CreateEnum
CREATE TYPE "VariationStatus" AS ENUM ('RAISED', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "contract_items" ADD COLUMN     "originalQuantity" DECIMAL(15,3);

-- CreateTable
CREATE TABLE "variation_orders" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "kind" "VariationKind" NOT NULL,
    "contractItemId" TEXT,
    "itemNo" TEXT NOT NULL,
    "rateCode" TEXT,
    "description" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "rateBasis" "VariationRateBasis",
    "quantity" DECIMAL(15,3) NOT NULL,
    "rate" DECIMAL(15,2) NOT NULL,
    "approvedQuantity" DECIMAL(15,3),
    "approvedRate" DECIMAL(15,2),
    "reason" TEXT NOT NULL,
    "approvalReference" TEXT,
    "decisionNote" TEXT NOT NULL DEFAULT '',
    "status" "VariationStatus" NOT NULL DEFAULT 'RAISED',
    "submittedAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "raisedById" TEXT,
    "decidedById" TEXT,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "variation_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "variation_orders_organizationId_status_idx" ON "variation_orders"("organizationId", "status");

-- CreateIndex
CREATE INDEX "variation_orders_contractItemId_idx" ON "variation_orders"("contractItemId");

-- CreateIndex
CREATE UNIQUE INDEX "variation_orders_contractId_code_key" ON "variation_orders"("contractId", "code");

-- AddForeignKey
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_contractItemId_fkey" FOREIGN KEY ("contractItemId") REFERENCES "contract_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_raisedById_fkey" FOREIGN KEY ("raisedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

