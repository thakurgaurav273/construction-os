import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ClientMaterialMovementType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Max,
  MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import {
  MAX_CONTRACT_ITEMS, MAX_CLIENT_SUPPLIED_MATERIALS, MAX_NORM_COMPONENTS, MAX_NOTE_LENGTH, MAX_WASTAGE_PERCENT,
} from '../billing.constants';

const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);
const MAX_RATE = 99_999_999;

export class NormComponentDto {
  @ApiProperty() @IsUUID() materialId!: string;

  @ApiProperty({ example: 8.2, description: "In the material's unit, per one unit of work" })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1_000_000)
  quantityPerUnit!: number;

  @ApiProperty({ example: 2, description: 'Permissible wastage on top of the theoretical quantity' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_WASTAGE_PERCENT)
  wastagePercent!: number;
}

export class SaveConsumptionNormDto {
  @ApiProperty({ example: 'RCC M25' }) @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @ApiProperty({ example: 'cum' }) @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(20) workUnit!: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(MAX_NOTE_LENGTH) notes?: string;

  @ApiProperty({ type: [NormComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_NORM_COMPONENTS)
  @ValidateNested({ each: true })
  @Type(() => NormComponentDto)
  components!: NormComponentDto[];
}

export class ItemNormDto {
  @ApiProperty() @IsUUID() contractItemId!: string;
  @ApiProperty({ nullable: true, description: 'null takes the norm off the item' })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  normId!: string | null;
}

export class SaveItemNormsDto {
  @ApiProperty({ type: [ItemNormDto] })
  @IsArray()
  @ArrayMaxSize(MAX_CONTRACT_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ItemNormDto)
  items!: ItemNormDto[];
}

export class ClientSuppliedMaterialDto {
  @ApiProperty() @IsUUID() materialId!: string;

  @ApiProperty({ example: 380, description: 'Rupees per unit the client recovers for material used' })
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(MAX_RATE)
  issueRate!: number;

  @ApiProperty({ example: 760, description: 'Rupees per unit recovered for consumption beyond the permissible wastage' })
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(MAX_RATE)
  penalRate!: number;
}

export class SaveClientSuppliedMaterialsDto {
  @ApiProperty({ type: [ClientSuppliedMaterialDto] })
  @IsArray()
  @ArrayMaxSize(MAX_CLIENT_SUPPLIED_MATERIALS)
  @ValidateNested({ each: true })
  @Type(() => ClientSuppliedMaterialDto)
  materials!: ClientSuppliedMaterialDto[];
}

export class RecordClientMaterialDto {
  @ApiProperty({ enum: ClientMaterialMovementType }) @IsEnum(ClientMaterialMovementType) type!: ClientMaterialMovementType;
  @ApiProperty() @IsUUID() materialId!: string;
  @ApiProperty() @IsUUID() warehouseId!: string;

  @ApiProperty({ example: 500 })
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) @Max(100_000_000)
  quantity!: number;

  @ApiProperty({ example: '2026-11-20' }) @IsDateString() movedOn!: string;
  @ApiPropertyOptional({ example: 'PG/CH/2211' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(60) challanNo?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(MAX_NOTE_LENGTH) note?: string;
}

export class ReconciliationQueryDto {
  @ApiPropertyOptional({ example: '2026-11-30', description: 'Work certified and material moved up to this day' })
  @IsOptional()
  @IsDateString()
  asOf?: string;
}
