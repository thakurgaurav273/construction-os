import { Module } from '@nestjs/common';
import { MailService } from '../../common/mail/mail.service';
import { PlatformAdminGuard } from '../ai/platform-admin.guard';
import { PlatformDemoRequestsController, PublicDemoRequestsController } from './demo-requests.controller';
import { DemoRequestsService } from './demo-requests.service';

@Module({
  controllers: [PublicDemoRequestsController, PlatformDemoRequestsController],
  providers: [DemoRequestsService, MailService, PlatformAdminGuard],
})
export class DemoRequestsModule {}
