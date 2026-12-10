import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { VariationKind, VariationRateBasis } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { MAX_NOTE_LENGTH } from '../billing.constants';

const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);

/**
 * A new item carries its own description, unit and rate. A quantity change names the BOQ item and is paid at that
 * item's contract rate, so those fields are ignored; the service checks which ones each kind needs.
 */
export class CreateVariationDto {
  @ApiProperty({ enum: VariationKind }) @IsEnum(VariationKind) kind!: VariationKind;

  @ApiPropertyOptional({ description: 'QUANTITY_CHANGE: the BOQ item being changed' })
  @IsOptional()
  @IsUUID()
  contractItemId?: string;

  @ApiPropertyOptional({ example: 'EI-1' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(30) itemNo?: string;
  @ApiPropertyOptional({ example: 'NS-1.1' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(40) rateCode?: string | null;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) description?: string;
  @ApiPropertyOptional({ example: 'Cum' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(20) unit?: string;
  @ApiPropertyOptional({ enum: VariationRateBasis }) @IsOptional() @IsEnum(VariationRateBasis) rateBasis?: VariationRateBasis;

  @ApiProperty({ description: 'NEW_ITEM: the quantity. QUANTITY_CHANGE: the change, negative for an omission.' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  quantity!: number;

  @ApiPropertyOptional({ description: 'NEW_ITEM: the proposed rate' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  rate?: number;

  @ApiProperty({ description: 'Why the change is needed, e.g. client instruction or site condition' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Say why this variation is needed' })
  @MaxLength(MAX_NOTE_LENGTH)
  reason!: string;
}

/** The kind is fixed once raised; switch kind by raising a new variation. */
export class UpdateVariationDto extends PartialType(OmitType(CreateVariationDto, ['kind'] as const)) {}

export class ApproveVariationDto {
  @ApiPropertyOptional({ description: 'Defaults to the quantity raised' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  approvedQuantity?: number;

  @ApiPropertyOptional({ description: 'New items only; defaults to the rate raised' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  approvedRate?: number;

  @ApiPropertyOptional({ description: 'Approval letter or reference number' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  approvalReference?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(MAX_NOTE_LENGTH) note?: string;
}

export class RejectVariationDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Say why it was rejected' })
  @MaxLength(MAX_NOTE_LENGTH)
  note!: string;
}
