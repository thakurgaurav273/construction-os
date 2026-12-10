import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { ProjectMembersService } from './project-members.service';
import { ProjectLifecycleService } from './project-lifecycle.service';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule, PlansModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectMembersService, ProjectLifecycleService],
})
export class ProjectsModule {}
