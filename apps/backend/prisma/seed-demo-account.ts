import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

// ─── Demo Account ─────────────────────────────────────────────────────────────
// The seed fills every organization that has an owner. On a fresh database there is none, so this creates a
// demo owner and organization first; the rest of the seed then gives it projects, workforce, stock and bills.

export const DEMO_OWNER = { name: 'Arjun Rao', email: 'demo@shreeganesh.example' };
const DEMO_ORGANIZATION = { name: 'Shree Ganesh Constructions', slug: 'sitepilot-demo', address: '4th Floor, Prestige Tech Park, Outer Ring Road, Bengaluru 560103', gstNumber: '29AAGCG4821K1ZQ' };

/** Same password as the seeded team members, so every demo role signs in the same way. */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'SitePilot@2026!';
const PASSWORD_HASH_ROUNDS = 10;

export async function ensureDemoAccount(prisma: PrismaClient): Promise<void> {
  const organization = await prisma.organization.upsert({
    where: { slug: DEMO_ORGANIZATION.slug },
    // Growth, so the demo's four projects and two stores fit its limits.
    create: { ...DEMO_ORGANIZATION, currency: 'INR', timezone: 'Asia/Kolkata', plan: 'GROWTH' },
    update: {},
  });

  const password = await bcrypt.hash(DEMO_PASSWORD, PASSWORD_HASH_ROUNDS);
  const owner = await prisma.user.upsert({
    where: { email: DEMO_OWNER.email },
    create: { ...DEMO_OWNER, password, status: 'ACTIVE', emailVerified: true, lastOrganizationId: organization.id },
    update: { password, status: 'ACTIVE' },
  });

  await prisma.userOrganization.upsert({
    where: { userId_organizationId: { userId: owner.id, organizationId: organization.id } },
    create: { userId: owner.id, organizationId: organization.id, role: 'OWNER' },
    update: { role: 'OWNER' },
  });

  console.log(`Demo account ready: ${DEMO_OWNER.email} (${DEMO_ORGANIZATION.name})`);
}
