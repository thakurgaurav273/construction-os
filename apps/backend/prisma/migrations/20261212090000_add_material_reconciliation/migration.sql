-- CreateEnum
CREATE TYPE "ClientMaterialMovementType" AS ENUM ('RECEIVED', 'RETURNED');

-- AlterEnum
ALTER TYPE "InventoryTransactionType" ADD VALUE 'RETURN_TO_SUPPLIER';

-- AlterTable
ALTER TABLE "contract_items" ADD COLUMN     "normId" TEXT;

-- CreateTable
CREATE TABLE "consumption_norms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "workUnit" TEXT NOT NULL,
    "notes" TEXT,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consumption_norms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consumption_norm_components" (
    "id" TEXT NOT NULL,
    "normId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantityPerUnit" DECIMAL(15,4) NOT NULL,
    "wastagePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "consumption_norm_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_supplied_materials" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "issueRate" DECIMAL(15,2) NOT NULL,
    "penalRate" DECIMAL(15,2) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_supplied_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_material_movements" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "ClientMaterialMovementType" NOT NULL,
    "supplyId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "quantity" DECIMAL(15,3) NOT NULL,
    "movedOn" DATE NOT NULL,
    "challanNo" TEXT,
    "note" TEXT,
    "recordedById" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_material_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consumption_norms_organizationId_idx" ON "consumption_norms"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "consumption_norms_organizationId_name_key" ON "consumption_norms"("organizationId", "name");

-- CreateIndex
CREATE INDEX "consumption_norm_components_materialId_idx" ON "consumption_norm_components"("materialId");

-- CreateIndex
CREATE UNIQUE INDEX "consumption_norm_components_normId_materialId_key" ON "consumption_norm_components"("normId", "materialId");

-- CreateIndex
CREATE INDEX "client_supplied_materials_organizationId_idx" ON "client_supplied_materials"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "client_supplied_materials_contractId_materialId_key" ON "client_supplied_materials"("contractId", "materialId");

-- CreateIndex
CREATE INDEX "client_material_movements_supplyId_idx" ON "client_material_movements"("supplyId");

-- CreateIndex
CREATE INDEX "client_material_movements_organizationId_idx" ON "client_material_movements"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "client_material_movements_code_organizationId_key" ON "client_material_movements"("code", "organizationId");

-- CreateIndex
CREATE INDEX "contract_items_normId_idx" ON "contract_items"("normId");

-- AddForeignKey
ALTER TABLE "contract_items" ADD CONSTRAINT "contract_items_normId_fkey" FOREIGN KEY ("normId") REFERENCES "consumption_norms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_norms" ADD CONSTRAINT "consumption_norms_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_norm_components" ADD CONSTRAINT "consumption_norm_components_normId_fkey" FOREIGN KEY ("normId") REFERENCES "consumption_norms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_norm_components" ADD CONSTRAINT "consumption_norm_components_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_supplied_materials" ADD CONSTRAINT "client_supplied_materials_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_supplied_materials" ADD CONSTRAINT "client_supplied_materials_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_supplied_materials" ADD CONSTRAINT "client_supplied_materials_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_material_movements" ADD CONSTRAINT "client_material_movements_supplyId_fkey" FOREIGN KEY ("supplyId") REFERENCES "client_supplied_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_material_movements" ADD CONSTRAINT "client_material_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_material_movements" ADD CONSTRAINT "client_material_movements_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_material_movements" ADD CONSTRAINT "client_material_movements_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

