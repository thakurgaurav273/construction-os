import { OrganizationPlan } from '@prisma/client';

export type PlanResource = 'projects' | 'members' | 'warehouses';

/** null means unlimited. Must match the limits listed in PLANS on the public pricing page. */
export const PLAN_LIMITS: Record<OrganizationPlan, Record<PlanResource, number | null>> = {
  STARTER: { projects: 1, members: 5, warehouses: 1 },
  GROWTH: { projects: 10, members: 50, warehouses: null },
  ENTERPRISE: { projects: null, members: null, warehouses: null },
};

export const PLAN_NAMES: Record<OrganizationPlan, string> = { STARTER: 'Starter', GROWTH: 'Growth', ENTERPRISE: 'Enterprise' };

export const TRIAL_DAYS = 14;
export const MAX_TRIAL_DAYS = 90;

const RESOURCE_WORDS: Record<PlanResource, { one: string; many: string; next: string }> = {
  projects: { one: 'active project', many: 'active projects', next: 'Complete or archive a project, or upgrade to add more.' },
  members: { one: 'team member', many: 'team members', next: 'Pending invitations count too. Upgrade to invite more people.' },
  warehouses: { one: 'warehouse', many: 'warehouses', next: 'Upgrade to add more stores.' },
};

interface PlanState {
  plan: OrganizationPlan;
  trialEndsAt: Date | null;
}

/** A Starter organization on its trial gets Growth limits until the trial ends, then drops back to Starter. */
export function effectivePlan(organization: PlanState, now: Date = new Date()): OrganizationPlan {
  return organization.plan === 'STARTER' && isOnTrial(organization, now) ? 'GROWTH' : organization.plan;
}

export function isOnTrial(organization: PlanState, now: Date = new Date()): boolean {
  return organization.plan === 'STARTER' && !!organization.trialEndsAt && organization.trialEndsAt > now;
}

export function limitMessage(plan: OrganizationPlan, resource: PlanResource, limit: number): string {
  const words = RESOURCE_WORDS[resource];
  return `Your ${PLAN_NAMES[plan]} plan includes ${limit} ${limit === 1 ? words.one : words.many}. ${words.next}`;
}
