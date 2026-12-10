import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards,
} from '@nestjs/common';
import { Audit } from '../../../common/audit';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PermissionsGuard, RequirePermission } from '../../../common/permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import {
  ReconciliationQueryDto, RecordClientMaterialDto, SaveClientSuppliedMaterialsDto, SaveConsumptionNormDto, SaveItemNormsDto,
} from '../dto/reconciliation.dto';
import { BillExportView } from '../import/ra-bill-export.service';
import { ClientMaterialMovementView, ClientMaterialsService, ClientMaterialsView } from './client-materials.service';
import { ConsumptionNormView, ConsumptionNormsService } from './consumption-norms.service';
import { ItemNormsService } from './item-norms.service';
import { MaterialReconciliationService } from './material-reconciliation.service';
import { ReconciliationExportService } from './reconciliation-export.service';
import type { ReconciliationView } from './reconciliation-view';

interface AuthUser { id: string; organizationId: string }

/**
 * Consumption norms belong to the material catalogue; putting them on a contract's items and setting up
 * client-supplied material is contract set-up; receiving that material is stores work. The statement is
 * billing information.
 */
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermission('billing.view')
export class ReconciliationController {
  constructor(
    private readonly norms: ConsumptionNormsService,
    private readonly itemNorms: ItemNormsService,
    private readonly clientMaterials: ClientMaterialsService,
    private readonly reconciliation: MaterialReconciliationService,
    private readonly exporter: ReconciliationExportService,
  ) {}

  @RequirePermission('material.view')
  @Get('consumption-norms')
  findNorms(@CurrentUser() user: AuthUser): Promise<ConsumptionNormView[]> {
    return this.norms.findAll(user.organizationId);
  }

  @RequirePermission('material.manage')
  @Audit('norm.created')
  @Post('consumption-norms')
  createNorm(@Body() dto: SaveConsumptionNormDto, @CurrentUser() user: AuthUser): Promise<ConsumptionNormView> {
    return this.norms.create(user.organizationId, dto);
  }

  @RequirePermission('material.manage')
  @Audit('norm.updated')
  @Patch('consumption-norms/:id')
  updateNorm(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveConsumptionNormDto, @CurrentUser() user: AuthUser): Promise<ConsumptionNormView> {
    return this.norms.update(id, user.organizationId, dto);
  }

  @RequirePermission('material.manage')
  @Audit('norm.deleted')
  @HttpCode(204)
  @Delete('consumption-norms/:id')
  removeNorm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<void> {
    return this.norms.remove(id, user.organizationId);
  }

  @RequirePermission('contract.manage')
  @Audit('reconciliation.item_norms_saved', { idParam: 'contractId' })
  @Put('contracts/:contractId/item-norms')
  saveItemNorms(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: SaveItemNormsDto,
    @CurrentUser() user: AuthUser,
  ): Promise<{ updated: number }> {
    return this.itemNorms.save(contractId, user.organizationId, dto);
  }

  @Get('contracts/:contractId/client-materials')
  findClientMaterials(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentUser() user: AuthUser): Promise<ClientMaterialsView> {
    return this.clientMaterials.find(contractId, user.organizationId);
  }

  @RequirePermission('contract.manage')
  @Audit('reconciliation.client_materials_saved', { idParam: 'contractId' })
  @Put('contracts/:contractId/client-materials')
  saveClientMaterials(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: SaveClientSuppliedMaterialsDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ClientMaterialsView> {
    return this.clientMaterials.save(contractId, user.organizationId, dto);
  }

  @RequirePermission('material.issue')
  @Audit('reconciliation.client_material_recorded')
  @Post('contracts/:contractId/client-materials/movements')
  recordClientMaterial(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: RecordClientMaterialDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ClientMaterialMovementView> {
    return this.clientMaterials.record(contractId, user.organizationId, user.id, dto);
  }

  @Get('contracts/:contractId/material-reconciliation')
  statement(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Query() query: ReconciliationQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ReconciliationView> {
    return this.reconciliation.statement(contractId, user.organizationId, query.asOf);
  }

  @Get('contracts/:contractId/material-reconciliation/export')
  exportStatement(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Query() query: ReconciliationQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<BillExportView> {
    return this.exporter.export(contractId, user.organizationId, query.asOf);
  }
}
