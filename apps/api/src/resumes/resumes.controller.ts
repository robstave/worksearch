import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ResumeDraft, ReviewedResume } from './resume.dto';
import { ResumesService } from './resumes.service';

type SessionRequest = { session: { userId: string } };

@Controller('resumes')
@UseGuards(AuthGuard)
export class ResumesController {
  constructor(private readonly resumes: ResumesService) {}

  @Get()
  list(@Req() req: SessionRequest) {
    return this.resumes.list(req.session.userId);
  }

  @Get(':id')
  async read(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.resumes.read(req.session.userId, id);
  }

  @Post()
  create(@Req() req: SessionRequest, @Body() draft: ResumeDraft) {
    return this.resumes.create(req.session.userId, draft);
  }

  @Patch(':id')
  update(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Body() draft: ReviewedResume,
  ) {
    return this.resumes.update(req.session.userId, id, draft);
  }

  @Patch(':id/applications/:applicationId')
  updateLinked(
    @Req() req: SessionRequest,
    @Param('id') id: string,
    @Param('applicationId') applicationId: string,
    @Body() draft: ReviewedResume,
  ) {
    return this.resumes.updateLinked(
      req.session.userId,
      id,
      applicationId,
      draft,
    );
  }
}
