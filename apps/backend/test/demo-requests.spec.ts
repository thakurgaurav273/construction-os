import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ConfigService } from '@nestjs/config';
import type { DemoRequest } from '@prisma/client';
import type { PrismaService } from '../src/database/prisma.service';
import type { MailService } from '../src/common/mail/mail.service';
import { DemoRequestsService } from '../src/modules/demo-requests/demo-requests.service';
import type { CreateDemoRequestDto } from '../src/modules/demo-requests/dto/demo-request.dto';

interface SentEmail { to: string; subject: string; html: string }

function setup(config: Record<string, string>) {
  const saved: DemoRequest[] = [];
  const sent: SentEmail[] = [];
  const prisma = {
    demoRequest: {
      create: async ({ data }: { data: Omit<DemoRequest, 'id' | 'status' | 'updatedByEmail' | 'createdAt' | 'updatedAt'> }): Promise<DemoRequest> => {
        const row: DemoRequest = { ...data, id: `req-${saved.length + 1}`, status: 'NEW', updatedByEmail: null, createdAt: new Date(), updatedAt: new Date() };
        saved.push(row);
        return row;
      },
    },
  } as unknown as PrismaService;
  const mail = { sendEmail: async (email: SentEmail): Promise<boolean> => { sent.push(email); return true; } } as unknown as MailService;
  const configService = { get: (key: string) => config[key] } as unknown as ConfigService;
  return { service: new DemoRequestsService(prisma, mail, configService), saved, sent };
}

const REQUEST: CreateDemoRequestDto = {
  name: 'Meera Joshi', company: 'Joshi <Infra>', email: 'meera@example.com', projectCount: '2 to 5 projects', message: 'Show <script>RA bills</script>',
};

/** The email goes out after create() returns; let it finish. */
const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe('demo requests', () => {
  it('saves the request and emails the sales inbox with the visitor text escaped', async () => {
    const { service, saved, sent } = setup({ SALES_INBOX_EMAIL: 'sales@example.com', PLATFORM_ADMIN_EMAILS: 'admin@example.com' });
    await service.create(REQUEST);
    await flush();

    assert.equal(saved.length, 1);
    assert.equal(saved[0].phone, null);
    assert.deepEqual(sent.map((email) => email.to), ['sales@example.com']);
    assert.equal(sent[0].subject, 'Demo request: Joshi <Infra>');
    assert.ok(sent[0].html.includes('Joshi &lt;Infra&gt;'));
    assert.ok(!sent[0].html.includes('<script>'));
  });

  it('emails the platform admins when no sales inbox is set', async () => {
    const { service, sent } = setup({ PLATFORM_ADMIN_EMAILS: 'a@example.com, b@example.com' });
    await service.create(REQUEST);
    await flush();
    assert.deepEqual(sent.map((email) => email.to), ['a@example.com', 'b@example.com']);
  });

  it('drops requests that fill in the honeypot field without saving or emailing', async () => {
    const { service, saved, sent } = setup({ SALES_INBOX_EMAIL: 'sales@example.com' });
    await service.create({ ...REQUEST, website: 'https://spam.example' });
    await flush();
    assert.equal(saved.length, 0);
    assert.equal(sent.length, 0);
  });
});
