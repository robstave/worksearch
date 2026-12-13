import {
  Injectable,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { ResumeDraft, ReviewedResume } from './resume.dto';

const summary = { id: true, key: true };
const listSummary = { ...summary, _count: { select: { applications: true } } };
const detail = { ...summary, text: true, revision: true };

async function save<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002')
        throw new ConflictException('Choose a different resume key.');
      if (err.code === 'P2025' || err.code === 'P2034') {
        throw new ConflictException('Resume changed. Reopen it before saving.');
      }
    }
    if (err instanceof HttpException) throw err;
    // ORM diagnostics can contain the submitted text. Keep them out of request logs.
    throw new InternalServerErrorException('Could not save the resume.');
  }
}

@Injectable()
export class ResumesService {
  constructor(private readonly db: PrismaService) {}

  async list(ownerId: string) {
    const resumes = await this.db.resume.findMany({
      where: { ownerId },
      orderBy: { key: 'asc' },
      select: listSummary,
    });
    return resumes.map(({ _count, ...resume }) => ({
      ...resume,
      applicationCount: _count.applications,
    }));
  }

  async read(ownerId: string, id: string) {
    const resume = await this.db.resume.findFirst({
      where: { id, ownerId },
      select: detail,
    });
    if (!resume) throw new NotFoundException('Resume not found');
    return resume;
  }

  create(ownerId: string, draft: ResumeDraft) {
    return save(
      this.db.resume.create({
        data: { ownerId, key: draft.key.trim(), text: draft.text },
        select: summary,
      }),
    );
  }

  update(ownerId: string, id: string, draft: ReviewedResume) {
    return save(
      this.db.resume.update({
        where: { id, ownerId, revision: draft.revision },
        data: {
          key: draft.key.trim(),
          text: draft.text,
          revision: randomUUID(),
        },
        select: summary,
      }),
    );
  }

  updateLinked(
    ownerId: string,
    id: string,
    applicationId: string,
    draft: ReviewedResume,
  ) {
    return save(
      this.db.$transaction(async (tx) => {
        // Serialize editors and concurrent links (the composite foreign key takes a key-share lock).
        const locked = await tx.$queryRaw<{ revision: string }[]>`
        SELECT revision FROM "Resume" WHERE id = ${id} AND "ownerId" = ${ownerId} FOR UPDATE`;
        if (!locked.length) throw new NotFoundException('Resume not found');
        if (locked[0].revision !== draft.revision)
          throw new ConflictException(
            'Resume changed. Reopen it before saving.',
          );
        const linked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Application" WHERE id = ${applicationId} AND "ownerId" = ${ownerId}
          AND "resumeId" = ${id} FOR UPDATE`;
        if (!linked.length)
          throw new ConflictException(
            'Application link changed. Reopen the application.',
          );
        const shared = await tx.application.findFirst({
          where: { resumeId: id, ownerId, id: { not: applicationId } },
          select: { id: true },
        });
        const key = draft.key.trim();
        if (!shared)
          return tx.resume.update({
            where: { id, ownerId },
            data: { key, text: draft.text, revision: randomUUID() },
            select: summary,
          });
        const prefix = key.slice(0, 82);
        const existing = await tx.resume.findMany({
          where: { ownerId, key: { startsWith: prefix + ' (copy' } },
          select: { key: true },
        });
        const keys = new Set(existing.map((item) => item.key));
        let copyKey = prefix + ' (copy)';
        for (let n = 2; keys.has(copyKey); n++)
          copyKey = prefix + ' (copy ' + n + ')';
        const copy = await tx.resume.create({
          data: { ownerId, key: copyKey, text: draft.text },
          select: summary,
        });
        await tx.application.update({
          where: { id: applicationId, ownerId, resumeId: id },
          data: { resumeId: copy.id },
        });
        return copy;
      }),
    );
  }
}
