import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrganizationPlan } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, ValidateIf } from 'class-validator';

export class UpdateTenantPlanDto {
  @ApiProperty({ enum: OrganizationPlan }) @IsEnum(OrganizationPlan) plan!: OrganizationPlan;

  @ApiPropertyOptional({ nullable: true, description: 'End of the Growth trial (Starter only); null ends it now. Omit to keep it.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsISO8601({ strict: true })
  trialEndsAt?: string | null;
}
