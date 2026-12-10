import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PlatformAdminGuard } from '../ai/platform-admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateTenantPlanDto } from './dto/update-tenant-plan.dto';
import { MAX_TRIAL_DAYS } from './plan-limits';
import { PlanView, PlansService } from './plans.service';

interface AuthUser { id: string; organizationId: string; email: string }

/** Every member can see the plan and how much of it is used, so nobody is surprised by a limit. */
@Controller('plan')
@UseGuards(JwtAuthGuard)
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  current(@CurrentUser() user: AuthUser): Promise<PlanView> {
    return this.plans.view(user.organizationId);
  }
}

@Controller('platform/tenants')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class PlatformPlansController {
  constructor(private readonly plans: PlansService) {}

  @Patch(':id/plan')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTenantPlanDto, @CurrentUser() user: AuthUser): Promise<PlanView> {
    const trialEndsAt = dto.trialEndsAt === undefined ? undefined : dto.trialEndsAt === null ? null : new Date(dto.trialEndsAt);
    if (trialEndsAt && trialEndsAt.getTime() > Date.now() + MAX_TRIAL_DAYS * 86_400_000) {
      throw new BadRequestException(`A trial can run at most ${MAX_TRIAL_DAYS} days from today.`);
    }
    return this.plans.setPlan(id, dto.plan, trialEndsAt, user.email);
  }
}
