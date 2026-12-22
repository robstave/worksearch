import type { AuthenticatedRequest } from '../auth/session';
import { MatchService } from './match.service';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';

import { ApplicationsService } from './applications.service';
import {
  CreateApplicationDto,
  UpdateApplicationDto,
  MoveApplicationDto,
  UpdateTransitionDto,
  AppState,
} from './dto/application.dto';
import { AuthGuard } from '../auth/auth.guard';

@Controller('applications')
@UseGuards(AuthGuard)
export class ApplicationsController {
  constructor(
    private readonly applicationsService: ApplicationsService,
    private readonly matches: MatchService,
  ) {}

  @Post(':id/score/preview')
  preview(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.matches.preview(req.session.userId, id);
  }

  @Post(':id/score')
  score(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.matches.score(req.session.userId, id, body);
  }

  @Get()
  async findAll(
    @Req() req: AuthenticatedRequest,
    @Query('state') state?: AppState,
    @Query('applicationId') applicationId?: string,
    @Query('companyId') companyId?: string,
    @Query('tag') tag?: string,
    @Query('search') search?: string,
    @Query('appliedDate') appliedDate?: string,
    @Query('sort')
    sort?:
      | 'updatedAt'
      | 'company'
      | 'ageInState'
      | 'appliedAt'
      | 'jobTitle'
      | 'state'
      | 'workLocation',
    @Query('order') order?: 'asc' | 'desc',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.findAll(ownerId, {
      state,
      applicationId,
      companyId,
      tag,
      search,
      appliedDate,
      sort,
      order,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('board')
  async getBoard(
    @Req() req: AuthenticatedRequest,
    @Query('limitPerState') limitPerState?: string,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.getBoardData(
      ownerId,
      limitPerState ? parseInt(limitPerState, 10) : undefined,
    );
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const ownerId = req.session.userId;
    return this.applicationsService.findOne(id, ownerId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateApplicationDto,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.create(ownerId, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateApplicationDto,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.update(id, ownerId, dto);
  }

  @Post(':id/move')
  async move(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: MoveApplicationDto,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.move(id, ownerId, dto);
  }

  @Patch(':id/transitions/:transitionId')
  async updateTransition(
    @Req() req: AuthenticatedRequest,
    @Param('transitionId') transitionId: string,
    @Body() dto: UpdateTransitionDto,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.updateTransition(
      transitionId,
      ownerId,
      dto,
    );
  }

  @Post(':id/reset')
  async reset(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const ownerId = req.session.userId;
    return this.applicationsService.reset(id, ownerId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const ownerId = req.session.userId;
    await this.applicationsService.remove(id, ownerId);
  }

  @Get('analytics/sankey')
  async getSankey(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.getSankeyData(ownerId);
  }

  @Get('analytics/stats')
  async getStats(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.getDashboardStats(ownerId);
  }

  @Get('analytics/timeline')
  async getTimeline(
    @Req() req: AuthenticatedRequest,
    @Query('days') days?: string,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.getDailyTimeline(
      ownerId,
      days ? parseInt(days, 10) : undefined,
    );
  }

  @Get('analytics/swimlane')
  async getSwimlane(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.getSwimlaneData(ownerId);
  }

  @Get('analytics/distribution/work-location')
  async getWorkLocationDistribution(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.getWorkLocationDistribution(ownerId);
  }

  @Get('analytics/distribution/tags')
  async getTagDistribution(
    @Req() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
  ) {
    const ownerId = req.session.userId;
    return this.applicationsService.getTagDistribution(
      ownerId,
      limit ? parseInt(limit, 10) : undefined,
    );
  }

  @Get('analytics/distribution/hot-interviews')
  async getHotInterviews(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.getHotInterviews(ownerId);
  }

  @Post('clean-hot')
  async cleanHot(@Req() req: AuthenticatedRequest) {
    const ownerId = req.session.userId;
    return this.applicationsService.cleanHot(ownerId);
  }
}
