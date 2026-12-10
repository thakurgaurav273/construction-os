import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards,
} from '@nestjs/common';
import { Audit } from '../../../common/audit';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PermissionsGuard, RequirePermission } from '../../../common/permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CreateEscalationBillDto, SaveEscalationRuleDto } from '../dto/escalation.dto';
import { BillExportView } from '../import/ra-bill-export.service';
import { EscalationBillDetailView, EscalationBillSummaryView } from './escalation-bill.mapper';
import { EscalationBillsService } from './escalation-bills.service';
import { EscalationExportService } from './escalation-export.service';
import { EscalationRuleView, EscalationRulesService } from './escalation-rules.service';

interface AuthUser { id: string; organizationId: string }

/**
 * A contract's escalation clause, and the escalation bills worked out from it. Setting up the clause is contract
 * set-up; preparing a bill is billing work; finalising fixes the amount, so it takes the certifying permission.
 */
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermission('billing.view')
export class EscalationController {
  constructor(
    private readonly rules: EscalationRulesService,
    private readonly bills: EscalationBillsService,
    private readonly exporter: EscalationExportService,
  ) {}

  @Get('contracts/:contractId/escalation-rule')
  findRule(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentUser() user: AuthUser): Promise<EscalationRuleView | null> {
    return this.rules.find(contractId, user.organizationId);
  }

  @RequirePermission('contract.manage')
  @Audit('escalation.rule_saved', { idParam: 'contractId' })
  @Put('contracts/:contractId/escalation-rule')
  saveRule(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: SaveEscalationRuleDto,
    @CurrentUser() user: AuthUser,
  ): Promise<EscalationRuleView> {
    return this.rules.save(contractId, user.organizationId, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('escalation.rule_removed', { idParam: 'contractId' })
  @HttpCode(204)
  @Delete('contracts/:contractId/escalation-rule')
  removeRule(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentUser() user: AuthUser): Promise<void> {
    return this.rules.remove(contractId, user.organizationId);
  }

  @Get('contracts/:contractId/escalation-bills')
  findBills(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentUser() user: AuthUser): Promise<EscalationBillSummaryView[]> {
    return this.bills.findAll(contractId, user.organizationId);
  }

  @RequirePermission('billing.prepare')
  @Audit('escalation.bill_created')
  @Post('contracts/:contractId/escalation-bills')
  createBill(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: CreateEscalationBillDto,
    @CurrentUser() user: AuthUser,
  ): Promise<EscalationBillDetailView> {
    return this.bills.create(contractId, user.organizationId, user.id, dto);
  }

  @Get('escalation-bills/:id')
  findBill(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<EscalationBillDetailView> {
    return this.bills.findOne(id, user.organizationId);
  }

  @Get('escalation-bills/:id/export')
  exportBill(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<BillExportView> {
    return this.exporter.export(id, user.organizationId);
  }

  @RequirePermission('billing.prepare')
  @Audit('escalation.bill_recalculated')
  @HttpCode(200)
  @Post('escalation-bills/:id/recalculate')
  recalculate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<EscalationBillDetailView> {
    return this.bills.recalculate(id, user.organizationId);
  }

  @RequirePermission('billing.certify')
  @Audit('escalation.bill_finalised')
  @HttpCode(200)
  @Post('escalation-bills/:id/finalise')
  finalise(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<EscalationBillDetailView> {
    return this.bills.finalise(id, user.organizationId, user.id);
  }

  @RequirePermission('billing.prepare')
  @Audit('escalation.bill_deleted')
  @HttpCode(204)
  @Delete('escalation-bills/:id')
  removeBill(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<void> {
    return this.bills.remove(id, user.organizationId);
  }
}
