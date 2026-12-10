import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Audit } from '../../../common/audit';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PermissionsGuard, RequirePermission } from '../../../common/permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MAX_VARIATION_ATTACHMENT_BYTES } from '../billing.constants';
import { ApproveVariationDto, CreateVariationDto, RejectVariationDto, UpdateVariationDto } from '../dto/variation.dto';
import { VariationView } from './variation.mapper';
import { VariationWorkflowService } from './variation-workflow.service';
import { VariationsService } from './variations.service';

interface AuthUser { id: string; organizationId: string }

/** The route names the contract `contractId` so audit entries point at the variation, not the contract. */
@Controller('contracts/:contractId/variations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermission('billing.view')
export class VariationsController {
  constructor(
    private readonly variations: VariationsService,
    private readonly workflow: VariationWorkflowService,
  ) {}

  @Get()
  findAll(@Param('contractId', ParseUUIDPipe) contractId: string, @CurrentUser() user: AuthUser): Promise<VariationView[]> {
    return this.variations.findAll(contractId, user.organizationId);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.raised')
  @Post()
  create(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() dto: CreateVariationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.variations.create(contractId, user.organizationId, user.id, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.updated', { idParam: 'variationId' })
  @Patch(':variationId')
  update(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @Body() dto: UpdateVariationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.variations.update(contractId, variationId, user.organizationId, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.submitted', { idParam: 'variationId' })
  @HttpCode(200)
  @Post(':variationId/submit')
  submit(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.workflow.submit(contractId, variationId, user.organizationId, user.id);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.approved', { idParam: 'variationId' })
  @HttpCode(200)
  @Post(':variationId/approve')
  approve(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @Body() dto: ApproveVariationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.workflow.approve(contractId, variationId, user.organizationId, user.id, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.rejected', { idParam: 'variationId' })
  @HttpCode(200)
  @Post(':variationId/reject')
  reject(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @Body() dto: RejectVariationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.workflow.reject(contractId, variationId, user.organizationId, user.id, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.attachment_added', { idParam: 'variationId' })
  @Post(':variationId/attachments')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_VARIATION_ATTACHMENT_BYTES } }))
  addAttachment(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.variations.addAttachment(contractId, variationId, user.organizationId, user.id, file);
  }

  @RequirePermission('contract.manage')
  @Audit('variation.attachment_removed', { idParam: 'variationId' })
  @Delete(':variationId/attachments/:documentId')
  removeAttachment(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Param('variationId', ParseUUIDPipe) variationId: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<VariationView> {
    return this.variations.removeAttachment(contractId, variationId, documentId, user.organizationId);
  }
}
