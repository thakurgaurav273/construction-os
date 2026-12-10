import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OrganizationPlan, Prisma, ProjectStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PLAN_LIMITS, PLAN_NAMES, PlanResource, effectivePlan, isOnTrial, limitMessage } from './plan-limits';

/** Projects that count against the plan: everything still being worked on. */
export const LIVE_PROJECT_STATUSES: ProjectStatus[] = [ProjectStatus.PLANNING, ProjectStatus.ACTIVE, ProjectStatus.ON_HOLD];

type Client = PrismaService | Prisma.TransactionClient;

export interface PlanUsageItem {
  used: number;
  /** null means unlimited. */
  limit: number | null;
}

export interface PlanView {
  plan: OrganizationPlan;
  /** The limits that apply now: Growth while a Starter organization is on its trial. */
  effectivePlan: OrganizationPlan;
  planName: string;
  onTrial: boolean;
  trialEndsAt: Date | null;
  trialDaysLeft: number;
  usage: Record<PlanResource, PlanUsageItem>;
}

/**
 * Plan limits, checked by the services that create projects, invitations and stores. Going over a limit never
 * deletes anything; it only blocks adding more until something is closed or the plan is upgraded.
 */
@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(private readonly prisma: PrismaService) {}

  async view(organizationId: string): Promise<PlanView> {
    const organization = await this.findOrganization(organizationId);
    const now = new Date();
    const current = effectivePlan(organization, now);
    const [projects, members, warehouses] = await Promise.all(
      (['projects', 'members', 'warehouses'] as const).map((resource) => this.countUsed(this.prisma, organizationId, resource)),
    );
    const onTrial = isOnTrial(organization, now);
    return {
      plan: organization.plan,
      effectivePlan: current,
      planName: PLAN_NAMES[current],
      onTrial,
      trialEndsAt: organization.trialEndsAt,
      trialDaysLeft: onTrial && organization.trialEndsAt ? Math.ceil((organization.trialEndsAt.getTime() - now.getTime()) / 86_400_000) : 0,
      usage: {
        projects: { used: projects, limit: PLAN_LIMITS[current].projects },
        members: { used: members, limit: PLAN_LIMITS[current].members },
        warehouses: { used: warehouses, limit: PLAN_LIMITS[current].warehouses },
      },
    };
  }

  /** Throws a PLAN_LIMIT error, which the app shows with an upgrade link, when one more would go over the plan. */
  async assertCanAdd(organizationId: string, resource: PlanResource, client: Client = this.prisma): Promise<void> {
    const organization = await this.findOrganization(organizationId, client);
    const plan = effectivePlan(organization);
    const limit = PLAN_LIMITS[plan][resource];
    if (limit === null) return;
    const used = await this.countUsed(client, organizationId, resource);
    if (used >= limit) throw new ForbiddenException({ message: limitMessage(plan, resource, limit), code: 'PLAN_LIMIT' });
  }

  /** Accepting an invitation adds the member its invitation already held a place for, so only members count here. */
  async assertCanJoin(organizationId: string, client: Client = this.prisma): Promise<void> {
    const organization = await this.findOrganization(organizationId, client);
    const plan = effectivePlan(organization);
    const limit = PLAN_LIMITS[plan].members;
    if (limit === null) return;
    const members = await client.userOrganization.count({ where: { organizationId } });
    if (members >= limit) {
      throw new ForbiddenException({ message: `This organization's ${PLAN_NAMES[plan]} plan is full. Ask its admin to upgrade, then open the invitation again.`, code: 'PLAN_LIMIT' });
    }
  }

  /** Platform console: change what a tenant is on, or extend its trial. */
  async setPlan(organizationId: string, plan: OrganizationPlan, trialEndsAt: Date | null | undefined, actorEmail: string): Promise<PlanView> {
    await this.findOrganization(organizationId);
    await this.prisma.organization.update({ where: { id: organizationId }, data: { plan, trialEndsAt } });
    this.logger.log(`Plan for organization ${organizationId} set to ${plan}${trialEndsAt ? ` (trial until ${trialEndsAt.toISOString()})` : ''} by ${actorEmail}`);
    return this.view(organizationId);
  }

  private async findOrganization(organizationId: string, client: Client = this.prisma): Promise<{ plan: OrganizationPlan; trialEndsAt: Date | null }> {
    const organization = await client.organization.findUnique({ where: { id: organizationId }, select: { plan: true, trialEndsAt: true } });
    if (!organization) throw new NotFoundException('Organization not found.');
    return organization;
  }

  private countUsed(client: Client, organizationId: string, resource: PlanResource): Promise<number> {
    if (resource === 'projects') {
      return client.project.count({ where: { organizationId, deletedAt: null, status: { in: LIVE_PROJECT_STATUSES } } });
    }
    if (resource === 'warehouses') return client.warehouse.count({ where: { organizationId, deletedAt: null } });
    return Promise.all([
      client.userOrganization.count({ where: { organizationId } }),
      client.invitation.count({ where: { organizationId, acceptedAt: null, expiresAt: { gt: new Date() } } }),
    ]).then(([members, pending]) => members + pending);
  }
}
