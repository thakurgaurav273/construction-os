import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PriceIndexSource } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Matches, Max,
  MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import {
  MAX_ESCALATION_COMPONENTS, MAX_INDEX_VALUES_PER_SAVE, MAX_NOTE_LENGTH,
} from '../billing.constants';

const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);
/** Months travel as YYYY-MM; indices are monthly, so a day would only invite mistakes. */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_MESSAGE = 'Use a month like 2026-04.';

export class CreatePriceIndexSeriesDto {
  @ApiProperty({ example: 'WPI - Cement' }) @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @ApiProperty({ enum: PriceIndexSource }) @IsEnum(PriceIndexSource) source!: PriceIndexSource;
  @ApiPropertyOptional({ example: 'Office of the Economic Adviser, base 2011-12' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(MAX_NOTE_LENGTH) notes?: string;
}

export class UpdatePriceIndexSeriesDto extends PartialType(CreatePriceIndexSeriesDto) {}

export class PriceIndexEntryDto {
  @ApiProperty() @IsUUID() seriesId!: string;
  @ApiProperty({ example: '2026-04' }) @Matches(MONTH, { message: MONTH_MESSAGE }) month!: string;

  @ApiProperty({ nullable: true, description: 'null clears the month' })
  @ValidateIf((_, value) => value !== null)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(99_999_999)
  value!: number | null;
}

export class SavePriceIndexValuesDto {
  @ApiProperty({ type: [PriceIndexEntryDto] })
  @IsArray()
  @ArrayMaxSize(MAX_INDEX_VALUES_PER_SAVE)
  @ValidateNested({ each: true })
  @Type(() => PriceIndexEntryDto)
  values!: PriceIndexEntryDto[];
}

export class EscalationComponentDto {
  @ApiProperty({ example: 'Cement' }) @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(60) name!: string;

  @ApiProperty({ example: 15, description: 'Share of the work value that moves with this index' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  sharePercent!: number;

  @ApiProperty() @IsUUID() seriesId!: string;
}

export class SaveEscalationRuleDto {
  @ApiProperty({ example: 'Clause 10CC' }) @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(60) clauseName!: string;
  @ApiProperty({ example: '2026-03', description: 'The base index month' }) @Matches(MONTH, { message: MONTH_MESSAGE }) baseMonth!: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(MAX_NOTE_LENGTH) notes?: string;

  @ApiProperty({ type: [EscalationComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ESCALATION_COMPONENTS)
  @ValidateNested({ each: true })
  @Type(() => EscalationComponentDto)
  components!: EscalationComponentDto[];
}

export class CreateEscalationBillDto {
  @ApiProperty({ example: '2026-04' }) @Matches(MONTH, { message: MONTH_MESSAGE }) periodFrom!: string;
  @ApiProperty({ example: '2026-06' }) @Matches(MONTH, { message: MONTH_MESSAGE }) periodTo!: string;
}
