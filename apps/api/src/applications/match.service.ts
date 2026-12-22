import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  hash,
  MatchProvider,
  rubric,
  validateResult,
  type Inputs,
} from './match.provider';

export function fingerprint(
  app: {
    resumeId: string | null;
    resume: { revision: string } | null;
    matchTextRevision: string;
  },
  profileRevision: string,
) {
  return hash(
    JSON.stringify([
      app.resumeId,
      app.resume?.revision,
      app.matchTextRevision,
      profileRevision,
      rubric?.hash,
    ]),
  );
}

export function redact(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(
      /[\w.!#$%&'*+/=?^_`{|}~-]{1,128}@[\w.-]+\.[a-z]{2,}\b/gi,
      '[email]',
    )
    .replace(
      /(?<!\w)(?:\+?\d{1,3}[ .-]?)?(?:\(\d{3}\) *|\d{3}[ .-]?)\d{3}[ .-]?\d{4}(?: *(?:ext\.?|x) *\d{1,6})?(?!\w)/gi,
      '[phone]',
    );
}

export function confirmed(source: Inputs, value: unknown): Inputs {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 4)
    throw new BadRequestException();
  const inputs = value as Inputs;
  for (const key of Object.keys(source) as (keyof Inputs)[]) {
    const text = inputs[key];
    if (
      typeof text !== 'string' ||
      text.length !== source[key].length ||
      Buffer.from(text).toString() !== text
    )
      throw new BadRequestException('Only masking is allowed.');
    for (let i = 0; i < text.length; i++)
      if (text[i] !== source[key][i] && text[i] !== '█')
        throw new BadRequestException('Only masking is allowed.');
  }
  if (!/[^█\s]/.test(inputs.resume) || !/[^█\s]/.test(inputs.jobDescriptionMd))
    throw new BadRequestException('Keep some resume and posting text.');
  return inputs;
}

@Injectable()
export class MatchService {
  private previews = new Map<
    string,
    { token: string; binding: string; expires: number }
  >();
  private running = new Set<string>();
  private attempts = new Map<string, number[]>();
  constructor(
    private db: PrismaService,
    private provider: MatchProvider,
  ) {}

  private async source(
    ownerId: string,
    id: string,
    db: Prisma.TransactionClient = this.db,
  ) {
    const user = await db.user.findUnique({
      where: { id: ownerId },
      select: { role: true, profileRevision: true, jobProfileMd: true },
    });
    if (!user || !['admin', 'aiuser'].includes(user.role))
      throw new ForbiddenException();
    const app = await db.application.findFirst({
      where: { ownerId, id },
      select: {
        resumeId: true,
        resume: { select: { text: true, revision: true, ownerId: true } },
        jobDescriptionMd: true,
        otherNotesMd: true,
        matchTextRevision: true,
      },
    });
    if (!app || (app.resume && app.resume.ownerId !== ownerId))
      throw new NotFoundException();
    const model = this.provider.model;
    if (!model || !rubric)
      throw new ServiceUnavailableException(
        'Gemini scoring is not configured.',
      );
    if (
      !app.resumeId ||
      !app.resume?.text.trim() ||
      !app.jobDescriptionMd.trim()
    )
      throw new BadRequestException('Save a resume and Job Description first.');
    const raw = {
      resume: app.resume.text,
      jobDescriptionMd: app.jobDescriptionMd,
      otherNotesMd: app.otherNotesMd,
      jobProfileMd: user.jobProfileMd,
    };
    if (Buffer.byteLength(JSON.stringify(raw)) > 70000)
      throw new BadRequestException('Shorten the combined inputs to 70 KB.');
    const inputs = {
      resume: redact(raw.resume),
      jobDescriptionMd: redact(raw.jobDescriptionMd),
      otherNotesMd: redact(raw.otherNotesMd),
      jobProfileMd: redact(raw.jobProfileMd),
    };
    const matchFingerprint = fingerprint(app, user.profileRevision);
    const provenance = {
      resumeId: app.resumeId,
      resumeRevision: app.resume.revision,
      profileRevision: user.profileRevision,
      provider: 'gemini',
      model,
      rubricVersion: rubric.version,
      rubricHash: rubric.hash,
    };
    return {
      inputs,
      provenance,
      matchFingerprint,
      system: rubric.text,
      binding: hash(
        JSON.stringify([ownerId, id, model, matchFingerprint, raw]),
      ),
    };
  }

  async preview(owner: string, id: string) {
    const { inputs, binding } = await this.source(owner, id);
    const token = randomUUID();
    for (const [key, item] of this.previews)
      if (item.expires <= Date.now()) this.previews.delete(key);
    this.previews.set(id, { token, binding, expires: Date.now() + 300000 });
    return { inputs, token };
  }

  async score(owner: string, id: string, body: Record<string, unknown>) {
    const source = await this.source(owner, id);
    const preview = this.previews.get(id);
    if (
      this.running.has(id) ||
      !preview ||
      preview.expires <= Date.now() ||
      preview.token !== body?.token ||
      preview.binding !== source.binding
    )
      throw new ConflictException(
        'Preview expired, inputs changed or match in progress. Review again.',
      );
    const inputs = confirmed(source.inputs, body.inputs);
    const now = Date.now();
    const recent = (this.attempts.get(owner) ?? []).filter(
      (t) => now - t < 60000,
    );
    if (recent.length >= 5)
      throw new HttpException('Wait one minute before scoring again.', 429);
    this.attempts.set(owner, [...recent, now]);
    this.previews.delete(id);
    this.running.add(id);
    try {
      const result = validateResult(
        await this.provider.generate(source.system, inputs),
      );
      return await this.db.$transaction(async (tx) => {
        // Lock only for the final recheck and publication, in resume editor lock order.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id=${owner} FOR SHARE`;
        await tx.$queryRaw`SELECT id FROM "Resume" WHERE id=${source.provenance.resumeId} AND "ownerId"=${owner} FOR SHARE`;
        await tx.$queryRaw`SELECT id FROM "Application" WHERE id=${id} AND "ownerId"=${owner} FOR UPDATE`;
        if ((await this.source(owner, id, tx)).binding !== source.binding)
          throw new ConflictException('Inputs changed. Review again.');
        const scoredAt = new Date();
        const latest = {
          matchScore: result.score,
          scoreNotesMd: result.scoreNotesMd,
          matchScoredAt: scoredAt,
        };
        await tx.applicationScoreRun.create({
          data: {
            applicationId: id,
            ...source.provenance,
            ...result,
            inputs,
            scoredAt,
          },
        });
        await tx.application.update({
          where: { id, ownerId: owner },
          data: { ...latest, matchFingerprint: source.matchFingerprint },
        });
        return { ...latest, provenance: source.provenance };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'Match failed. Review again and retry.',
      );
    } finally {
      this.running.delete(id);
    }
  }
}
