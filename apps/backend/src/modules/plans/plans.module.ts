import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { PlatformAdminGuard } from '../ai/platform-admin.guard';
import { PlansController, PlatformPlansController } from './plans.controller';
import { PlansService } from './plans.service';

/** Plans and their limits. Other modules import it to check a limit before creating something. */
@Module({
  imports: [DatabaseModule],
  controllers: [PlansController, PlatformPlansController],
  providers: [PlansService, PlatformAdminGuard],
  exports: [PlansService],
})
export class PlansModule {}
