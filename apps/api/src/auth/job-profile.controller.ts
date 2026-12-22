import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthGuard } from './auth.guard';

type SessionRequest = { session: { userId: string } };

@Controller('auth/profile/job-profile')
@UseGuards(AuthGuard)
export class JobProfileController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async read(@Req() req: SessionRequest) {
    const user = await this.db.user.findUnique({
      where: { id: req.session.userId },
      select: { jobProfileMd: true, profileRevision: true },
    });
    if (!user) throw new UnauthorizedException();
    return { jobProfileMd: user.jobProfileMd, revision: user.profileRevision };
  }

  @Patch()
  async save(
    @Req() req: SessionRequest,
    @Body() body: Record<string, unknown>,
  ) {
    const { jobProfileMd, revision } = body ?? {};
    if (
      typeof jobProfileMd !== 'string' ||
      jobProfileMd.length > 20000 ||
      jobProfileMd.includes('\0') ||
      Buffer.from(jobProfileMd).toString() !== jobProfileMd ||
      typeof revision !== 'string' ||
      Object.keys(body).length !== 2
    )
      throw new BadRequestException(
        'Provide a revision and up to 20,000 characters.',
      );
    const current = await this.read(req);
    const next =
      current.jobProfileMd === jobProfileMd ? revision : randomUUID();
    const result = await this.db.user.updateMany({
      where: {
        id: req.session.userId,
        profileRevision: revision,
      },
      data: { jobProfileMd, profileRevision: next },
    });
    if (!result.count)
      throw new ConflictException('Job Profile changed. Reload before saving.');
    return { jobProfileMd, revision: next };
  }
}
