import {
  Body, Controller, Get, HttpCode, HttpStatus, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { DemoRequest, DemoRequestStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from '../ai/platform-admin.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DemoRequestsService } from './demo-requests.service';
import { CreateDemoRequestDto, UpdateDemoRequestStatusDto } from './dto/demo-request.dto';

/** Anyone can send the form, so a visitor (by IP) gets a few tries every ten minutes. */
const DEMO_REQUEST_RATE_LIMIT = { default: { limit: 5, ttl: 10 * 60_000 } };

const statusQuery = new ParseEnumPipe(DemoRequestStatus, { optional: true });

/** The public site's "Book a demo" form. No sign-in. */
@Controller('public/demo-requests')
export class PublicDemoRequestsController {
  constructor(private readonly demoRequests: DemoRequestsService) {}

  @Throttle(DEMO_REQUEST_RATE_LIMIT)
  @HttpCode(HttpStatus.CREATED)
  @Post()
  async create(@Body() dto: CreateDemoRequestDto): Promise<{ success: true; message: string; data: null }> {
    await this.demoRequests.create(dto);
    return { success: true, message: 'Thanks. We will reply within one working day.', data: null };
  }
}

/** Demo requests for the SitePilot team, in the platform console. */
@Controller('platform/demo-requests')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class PlatformDemoRequestsController {
  constructor(private readonly demoRequests: DemoRequestsService) {}

  @Get()
  list(@Query('status', statusQuery) status?: DemoRequestStatus): Promise<DemoRequest[]> {
    return this.demoRequests.list(status);
  }

  @Patch(':id')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDemoRequestStatusDto,
    @CurrentUser() user: { email: string },
  ): Promise<DemoRequest> {
    return this.demoRequests.updateStatus(id, dto.status, user.email);
  }
}
