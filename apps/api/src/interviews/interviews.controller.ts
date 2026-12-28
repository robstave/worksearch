import type { AuthenticatedRequest } from '../auth/session';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  HttpCode,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { InterviewsService } from './interviews.service';
import { CreateInterviewDto, UpdateInterviewDto } from './dto/interview.dto';
import { AuthGuard } from '../auth/auth.guard';

@Controller('interviews')
@UseGuards(AuthGuard)
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Get()
  findAll(
    @Req() req: AuthenticatedRequest,
    @Query('search') search?: string,
    @Query('sort') sort?: 'name' | 'updatedAt',
    @Query('order') order?: 'asc' | 'desc',
  ) {
    return this.interviewsService.findAll(
      req.session.userId,
      search,
      sort,
      order,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.interviewsService.findOne(id, req.session.userId);
  }

  @Post()
  create(@Body() dto: CreateInterviewDto, @Req() req: AuthenticatedRequest) {
    return this.interviewsService.create(req.session.userId, dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateInterviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.interviewsService.update(id, req.session.userId, dto);
  }

  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.interviewsService.remove(id, req.session.userId);
  }
}
