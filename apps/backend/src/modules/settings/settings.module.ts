import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { OrganizationSettingsService } from './organization-settings.service';
import { MailService } from '../../common/mail/mail.service';
import { IntegrationsService } from './integrations.service';
import { PlatformIntegrationsController } from './platform-integrations.controller';
import { PlatformIntegrationsService } from './platform-integrations.service';
import { RolePermissionsService } from './role-permissions.service';

@Module({
  imports: [PlansModule],
  controllers: [SettingsController, PlatformIntegrationsController],
  providers: [SettingsService, OrganizationSettingsService, IntegrationsService, PlatformIntegrationsService, RolePermissionsService, MailService],
})
export class SettingsModule {}