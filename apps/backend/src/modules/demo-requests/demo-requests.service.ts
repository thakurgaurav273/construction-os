import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DemoRequest, DemoRequestStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../common/mail/mail.service';
import { platformAdminEmails } from '../../common/platform/platform-admins';
import { escapeHtml } from '../../common/utils/escape-html';
import type { CreateDemoRequestDto } from './dto/demo-request.dto';

const LIST_LIMIT = 200;

@Injectable()
export class DemoRequestsService {
  private readonly logger = new Logger(DemoRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Saves the request and tells the sales inbox. The email is sent after the response so a slow or failing
   * mail provider never loses the request or keeps the visitor waiting.
   */
  async create(dto: CreateDemoRequestDto): Promise<void> {
    if (dto.website) {
      this.logger.warn('Dropped a demo request with the honeypot field filled in');
      return;
    }

    const request = await this.prisma.demoRequest.create({
      data: {
        name: dto.name,
        company: dto.company,
        email: dto.email,
        phone: dto.phone || null,
        role: dto.role || null,
        projectCount: dto.projectCount || null,
        message: dto.message ?? '',
      },
    });

    this.notifySales(request).catch((error: unknown) => {
      this.logger.error('Demo request email failed', error instanceof Error ? error.stack : undefined);
    });
  }

  list(status?: DemoRequestStatus): Promise<DemoRequest[]> {
    return this.prisma.demoRequest.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    });
  }

  async updateStatus(id: string, status: DemoRequestStatus, adminEmail: string): Promise<DemoRequest> {
    const existing = await this.prisma.demoRequest.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Demo request not found.');
    const updated = await this.prisma.demoRequest.update({ where: { id }, data: { status, updatedByEmail: adminEmail } });
    this.logger.log(`Demo request ${id} marked ${status} by ${adminEmail}.`);
    return updated;
  }

  /** SALES_INBOX_EMAIL, or the platform admins when it isn't set. */
  private salesRecipients(): string[] {
    const inbox = this.config.get<string>('SALES_INBOX_EMAIL')?.trim();
    return inbox ? [inbox] : platformAdminEmails(this.config);
  }

  private async notifySales(request: DemoRequest): Promise<void> {
    const recipients = this.salesRecipients();
    if (recipients.length === 0) {
      this.logger.warn('Demo request saved, but no SALES_INBOX_EMAIL or PLATFORM_ADMIN_EMAILS is set to tell');
      return;
    }

    const rows: [string, string | null][] = [
      ['Name', request.name],
      ['Company', request.company],
      ['Email', request.email],
      ['Phone', request.phone],
      ['Role', request.role],
      ['Projects running', request.projectCount],
    ];
    const table = rows
      .filter((row): row is [string, string] => Boolean(row[1]))
      .map(([label, value]) => `<tr><td style="padding:4px 16px 4px 0;color:#666">${label}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`)
      .join('');
    const message = request.message ? `<p style="white-space:pre-wrap">${escapeHtml(request.message)}</p>` : '';
    const html = `<h2>New demo request</h2><table>${table}</table>${message}<p style="color:#666">Reply to ${escapeHtml(request.email)} within one working day. All requests are listed in the platform console.</p>`;

    await Promise.all(recipients.map((to) => this.mail.sendEmail({ to, subject: `Demo request: ${request.company}`, html })));
  }
}
