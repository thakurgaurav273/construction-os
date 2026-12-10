import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { DataImportModule } from '../data-import/data-import.module';
import { DocumentsModule } from '../documents/documents.module';
import { FinanceModule } from '../finance/finance.module';
import { BillingImportController } from './import/billing-import.controller';
import { ItemLinksService } from './margin/item-links.service';
import { MarginController } from './margin/margin.controller';
import { MarginService } from './margin/margin.service';
import { MaterialRecoveryService } from './recovery/material-recovery.service';
import { BoqImportService } from './import/boq-import.service';
import { MeasurementImportService } from './import/measurement-import.service';
import { RaBillExportService } from './import/ra-bill-export.service';
import { ProcurementModule } from '../procurement/procurement.module';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { ContractItemsService } from './contract-items.service';
import { ContractsController } from './contracts.controller';
import { ContractsService } from './contracts.service';
import { RaBillHistoryService } from './ra-bill-history.service';
import { RaBillTotalsService } from './ra-bill-totals.service';
import { RaBillWorkflowService } from './ra-bill-workflow.service';
import { RaBillsController } from './ra-bills.controller';
import { RaBillsService } from './ra-bills.service';
import { RaBillReceiptsService } from './ra-bill-receipts.service';
import { RaBillSettlementService } from './ra-bill-settlement.service';
import { ReceivablesController } from './receivables.controller';
import { ReceivablesService } from './receivables.service';
import { RetentionService } from './retention.service';
import { EscalationBillsService } from './escalation/escalation-bills.service';
import { EscalationCalculatorService } from './escalation/escalation-calculator.service';
import { EscalationController } from './escalation/escalation.controller';
import { EscalationExportService } from './escalation/escalation-export.service';
import { EscalationRulesService } from './escalation/escalation-rules.service';
import { PriceIndexImportService } from './escalation/price-index-import.service';
import { PriceIndicesController } from './escalation/price-indices.controller';
import { PriceIndicesService } from './escalation/price-indices.service';
import { VariationWorkflowService } from './variations/variation-workflow.service';
import { ClientMaterialsService } from './reconciliation/client-materials.service';
import { ConsumptionNormsService } from './reconciliation/consumption-norms.service';
import { ItemNormsService } from './reconciliation/item-norms.service';
import { MaterialReconciliationService } from './reconciliation/material-reconciliation.service';
import { ReconciliationController } from './reconciliation/reconciliation.controller';
import { ReconciliationExportService } from './reconciliation/reconciliation-export.service';
import { InventoryModule } from '../inventory/inventory.module';
import { VariationsController } from './variations/variations.controller';
import { VariationsService } from './variations/variations.service';

/** Contracts with a BOQ, billed in running account bills, in either direction (to clients or from subcontractors). */
@Module({
  imports: [DatabaseModule, AuthModule, ProcurementModule, FinanceModule, DataImportModule, DocumentsModule, InventoryModule],
  controllers: [ClientsController, ContractsController, RaBillsController, ReceivablesController, BillingImportController, MarginController, VariationsController,
    PriceIndicesController, EscalationController, ReconciliationController],
  providers: [
    ClientsService,
    ContractsService,
    ContractItemsService,
    RaBillTotalsService,
    RaBillHistoryService,
    RaBillsService,
    RaBillWorkflowService,
    RaBillSettlementService,
    RaBillReceiptsService,
    ReceivablesService,
    RetentionService,
    BoqImportService,
    MeasurementImportService,
    RaBillExportService,
    MaterialRecoveryService,
    ItemLinksService,
    MarginService,
    VariationsService,
    VariationWorkflowService,
    PriceIndicesService,
    PriceIndexImportService,
    EscalationRulesService,
    EscalationCalculatorService,
    EscalationBillsService,
    EscalationExportService,
    ConsumptionNormsService,
    ItemNormsService,
    ClientMaterialsService,
    MaterialReconciliationService,
    ReconciliationExportService,
  ],
  exports: [ReceivablesService],
})
export class BillingModule {}
