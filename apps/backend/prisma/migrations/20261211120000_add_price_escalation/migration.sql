-- CreateEnum
CREATE TYPE "PriceIndexSource" AS ENUM ('WPI', 'CPI_IW', 'RBI', 'STATE', 'OTHER');

-- CreateEnum
CREATE TYPE "EscalationBillStatus" AS ENUM ('DRAFT', 'FINAL');

-- CreateTable
CREATE TABLE "price_index_series" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source" "PriceIndexSource" NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_index_series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_index_values" (
    "id" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "value" DECIMAL(12,4) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_index_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_rules" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "clauseName" TEXT NOT NULL,
    "baseMonth" DATE NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "escalation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_components" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sharePercent" DECIMAL(5,2) NOT NULL,
    "seriesId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "escalation_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_bills" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "periodFrom" DATE NOT NULL,
    "periodTo" DATE NOT NULL,
    "status" "EscalationBillStatus" NOT NULL DEFAULT 'DRAFT',
    "clauseName" TEXT NOT NULL,
    "baseMonth" DATE NOT NULL,
    "grossWorkDone" DECIMAL(15,2) NOT NULL,
    "excludedAmount" DECIMAL(15,2) NOT NULL,
    "workDoneValue" DECIMAL(15,2) NOT NULL,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "preparedById" TEXT,
    "finalisedById" TEXT,
    "finalisedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "escalation_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_bill_lines" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "seriesName" TEXT NOT NULL,
    "sharePercent" DECIMAL(5,2) NOT NULL,
    "baseIndex" DECIMAL(12,4) NOT NULL,
    "currentIndex" DECIMAL(12,4) NOT NULL,
    "monthlyIndices" JSONB NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "escalation_bill_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_bill_sources" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "raBillId" TEXT NOT NULL,
    "grossAmount" DECIMAL(15,2) NOT NULL,
    "excludedAmount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "escalation_bill_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "price_index_series_organizationId_name_key" ON "price_index_series"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "price_index_values_seriesId_month_key" ON "price_index_values"("seriesId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "escalation_rules_contractId_key" ON "escalation_rules"("contractId");

-- CreateIndex
CREATE INDEX "escalation_components_ruleId_idx" ON "escalation_components"("ruleId");

-- CreateIndex
CREATE INDEX "escalation_bills_organizationId_status_idx" ON "escalation_bills"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "escalation_bills_contractId_sequence_key" ON "escalation_bills"("contractId", "sequence");

-- CreateIndex
CREATE INDEX "escalation_bill_lines_billId_idx" ON "escalation_bill_lines"("billId");

-- CreateIndex
CREATE UNIQUE INDEX "escalation_bill_sources_raBillId_key" ON "escalation_bill_sources"("raBillId");

-- CreateIndex
CREATE INDEX "escalation_bill_sources_billId_idx" ON "escalation_bill_sources"("billId");

-- AddForeignKey
ALTER TABLE "price_index_series" ADD CONSTRAINT "price_index_series_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_index_values" ADD CONSTRAINT "price_index_values_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "price_index_series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_rules" ADD CONSTRAINT "escalation_rules_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_rules" ADD CONSTRAINT "escalation_rules_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_components" ADD CONSTRAINT "escalation_components_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "escalation_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_components" ADD CONSTRAINT "escalation_components_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "price_index_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bills" ADD CONSTRAINT "escalation_bills_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bills" ADD CONSTRAINT "escalation_bills_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bills" ADD CONSTRAINT "escalation_bills_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bills" ADD CONSTRAINT "escalation_bills_finalisedById_fkey" FOREIGN KEY ("finalisedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bill_lines" ADD CONSTRAINT "escalation_bill_lines_billId_fkey" FOREIGN KEY ("billId") REFERENCES "escalation_bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bill_sources" ADD CONSTRAINT "escalation_bill_sources_billId_fkey" FOREIGN KEY ("billId") REFERENCES "escalation_bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_bill_sources" ADD CONSTRAINT "escalation_bill_sources_raBillId_fkey" FOREIGN KEY ("raBillId") REFERENCES "ra_bills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

