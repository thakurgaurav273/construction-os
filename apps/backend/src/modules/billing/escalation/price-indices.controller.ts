import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, UploadedFile,
  UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Audit } from '../../../common/audit';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PermissionsGuard, RequirePermission } from '../../../common/permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MAX_IMPORT_FILE_BYTES } from '../../data-import/import-definitions';
import { CreatePriceIndexSeriesDto, SavePriceIndexValuesDto, UpdatePriceIndexSeriesDto } from '../dto/escalation.dto';
import { PriceIndexImportService, PriceIndexImportView } from './price-index-import.service';
import { PriceIndexSeriesView, PriceIndicesService } from './price-indices.service';

interface AuthUser { id: string; organizationId: string }

/** The organization's monthly index table, read by every contract's escalation clause. */
@Controller('price-indices')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermission('billing.view')
export class PriceIndicesController {
  constructor(
    private readonly indices: PriceIndicesService,
    private readonly importer: PriceIndexImportService,
  ) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser): Promise<PriceIndexSeriesView[]> {
    return this.indices.findAll(user.organizationId);
  }

  @RequirePermission('contract.manage')
  @Audit('price_index.series_created')
  @Post()
  create(@Body() dto: CreatePriceIndexSeriesDto, @CurrentUser() user: AuthUser): Promise<PriceIndexSeriesView> {
    return this.indices.create(user.organizationId, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('price_index.values_saved')
  @Put('values')
  saveValues(@Body() dto: SavePriceIndexValuesDto, @CurrentUser() user: AuthUser): Promise<PriceIndexSeriesView[]> {
    return this.indices.saveValues(user.organizationId, dto.values);
  }

  @RequirePermission('contract.manage')
  @Audit('price_index.imported')
  @HttpCode(200)
  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_BYTES } }))
  importSheet(@UploadedFile() file: Express.Multer.File | undefined, @CurrentUser() user: AuthUser): Promise<PriceIndexImportView> {
    if (!file) throw new BadRequestException('Choose an Excel file to import.');
    return this.importer.importSheet(user.organizationId, file.buffer);
  }

  @RequirePermission('contract.manage')
  @Audit('price_index.series_updated')
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePriceIndexSeriesDto, @CurrentUser() user: AuthUser): Promise<PriceIndexSeriesView> {
    return this.indices.update(id, user.organizationId, dto);
  }

  @RequirePermission('contract.manage')
  @Audit('price_index.series_deleted')
  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<void> {
    return this.indices.remove(id, user.organizationId);
  }
}
