import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { PrismaService } from '../../src/database/prisma.service';
import { PlansService } from '../../src/modules/plans/plans.service';
import { ProjectLifecycleService } from '../../src/modules/projects/project-lifecycle.service';
import { ProjectsService } from '../../src/modules/projects/projects.service';
import { connectTestDatabase } from './support/test-database';
import { createOrganization } from './support/fixtures';

const DAY_MS = 86_400_000;

/** Plan limits are checked by the services that create things; the fixture org has 3 members and 1 active project. */
describe('plan limits', () => {
  let prisma: PrismaService;
  let plans: PlansService;
  let projects: ProjectsService;
  let lifecycle: ProjectLifecycleService;

  before(async () => {
    prisma = await connectTestDatabase();
    plans = new PlansService(prisma);
    projects = new ProjectsService(prisma, plans);
    lifecycle = new ProjectLifecycleService(prisma, plans);
  });
  after(() => prisma.$disconnect());

  const isPlanLimit = (error: unknown): boolean =>
    typeof error === 'object' && error !== null && 'getResponse' in error
    && (error as { getResponse: () => { code?: string } }).getResponse().code === 'PLAN_LIMIT';

  it('blocks a second live project on Starter, and frees the slot when one is archived', async () => {
    const org = await createOrganization(prisma, 'Plan Projects');
    await assert.rejects(projects.create(org.organizationId, org.owner.id, { name: 'Second site', code: 'S-2' }), isPlanLimit);
    assert.equal(await prisma.project.count({ where: { organizationId: org.organizationId } }), 1, 'nothing is created when refused');

    const completed = await projects.create(org.organizationId, org.owner.id, { name: 'Handed over', code: 'S-3', status: 'COMPLETED' });
    assert.ok(completed, 'a completed project does not count');

    await lifecycle.archive(org.projectId, org.organizationId, org.owner.id);
    assert.ok(await projects.create(org.organizationId, org.owner.id, { name: 'Second site', code: 'S-2' }));
    await assert.rejects(lifecycle.restore(org.projectId, org.organizationId, org.owner.id), isPlanLimit, 'restoring would go over');
  });

  it('gives Growth limits during the trial and Starter limits once it ends', async () => {
    const org = await createOrganization(prisma, 'Plan Trial');
    await prisma.organization.update({ where: { id: org.organizationId }, data: { trialEndsAt: new Date(Date.now() + 3 * DAY_MS) } });
    const onTrial = await plans.view(org.organizationId);
    assert.equal(onTrial.effectivePlan, 'GROWTH');
    assert.equal(onTrial.onTrial, true);
    assert.equal(onTrial.trialDaysLeft, 3);
    assert.ok(await projects.create(org.organizationId, org.owner.id, { name: 'Trial site', code: 'T-2' }));

    await prisma.organization.update({ where: { id: org.organizationId }, data: { trialEndsAt: new Date(Date.now() - DAY_MS) } });
    const ended = await plans.view(org.organizationId);
    assert.equal(ended.effectivePlan, 'STARTER');
    assert.deepEqual(ended.usage.projects, { used: 2, limit: 1 }, 'over the limit after the trial: nothing is removed');
    await assert.rejects(plans.assertCanAdd(org.organizationId, 'projects'), isPlanLimit);
  });

  it('counts pending invitations towards members, and stores against the warehouse limit', async () => {
    const org = await createOrganization(prisma, 'Plan Members');
    const invite = (email: string) => prisma.invitation.create({
      data: { email, token: email, role: 'VIEWER', organizationId: org.organizationId, invitedById: org.owner.id, expiresAt: new Date(Date.now() + DAY_MS) },
    });
    await invite(`a-${org.organizationId}@integration.test`);
    await plans.assertCanAdd(org.organizationId, 'members');
    await invite(`b-${org.organizationId}@integration.test`);
    await assert.rejects(plans.assertCanAdd(org.organizationId, 'members'), isPlanLimit);
    await plans.assertCanJoin(org.organizationId);

    await plans.assertCanAdd(org.organizationId, 'warehouses');
    await prisma.warehouse.create({ data: { name: 'Main store', code: `MS-${org.organizationId.slice(0, 6)}`, organizationId: org.organizationId } });
    await assert.rejects(plans.assertCanAdd(org.organizationId, 'warehouses'), isPlanLimit);

    const enterprise = await plans.setPlan(org.organizationId, 'ENTERPRISE', null, 'admin@integration.test');
    assert.deepEqual(enterprise.usage.members, { used: 5, limit: null });
    await plans.assertCanAdd(org.organizationId, 'warehouses');
  });
});
