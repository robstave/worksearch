import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MatchService, confirmed, redact } from './match.service';
import { GeminiProvider, rubric, validateResult } from './match.provider';
import type { PrismaService } from '../prisma/prisma.service';

const valid = {
  score: 0,
  scoreNotesMd: 'The submitted resume lacks design experience.',
  matched: [],
  missing: ['Design'],
  tip: 'Show design work.',
};
const inputs = {
  resume: 'Go',
  jobDescriptionMd: 'Designer',
  otherNotesMd: 'Name',
  jobProfileMd: '',
};

describe('match review', () => {
  it('loads the controlled rubric and masks contacts', () => {
    expect(rubric?.version).toBe('v0.3');
    expect(redact('Email a+b@example.org or +1 (212) 555-1234')).toBe(
      'Email [email] or [phone]',
    );
    expect(
      confirmed(inputs, { ...inputs, otherNotesMd: '████' }).otherNotesMd,
    ).toBe('████');
    for (const change of [
      { resume: 'XX' },
      { jobDescriptionMd: '████████' },
      { extra: true },
      { jobProfileMd: 'injected' },
    ])
      expect(() => confirmed(inputs, { ...inputs, ...change })).toThrow(
        BadRequestException,
      );
  });
  it('requires a complete bounded result, including rationale', () => {
    for (const score of [0, 100])
      expect(validateResult({ ...valid, score }).score).toBe(score);
    for (const change of [
      { score: 101 },
      { score: -1 },
      { score: 1.5 },
      { score: '10' },
      { scoreNotesMd: undefined },
      { scoreNotesMd: ' ' },
      { tip: 'x'.repeat(501) },
      { matched: [4] },
      { extra: true },
    ])
      expect(() => validateResult({ ...valid, ...change })).toThrow(
        BadGatewayException,
      );
  });
  it('rejects truncated Gemini output without a retry', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'MAX_TOKENS',
              content: { parts: [{ text: JSON.stringify(valid) }] },
            },
          ],
        }),
      ),
    );
    try {
      await expect(
        new GeminiProvider().generate('test', inputs),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      fetchMock.mockRestore();
    }
  });
});

describe('match lifecycle', () => {
  function fixture() {
    const user = {
      role: 'aiuser',
      profileRevision: '1',
      jobProfileMd: 'test@example.org',
    };
    const app = {
      resumeId: 'r',
      resume: { revision: 'a', ownerId: 'u', text: 'Go' },
      jobDescriptionMd: 'Designer',
      otherNotesMd: '',
      matchTextRevision: '1',
    };
    const db = {
      user: { findUnique: jest.fn().mockResolvedValue(user) },
      application: {
        findFirst: jest.fn().mockResolvedValue(app),
        update: jest.fn(),
      },
      applicationScoreRun: { create: jest.fn() },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    db.$transaction.mockImplementation(
      (fn: (tx: unknown) => Promise<unknown>) => fn(db),
    );
    const provider = {
      model: 'synthetic' as string | undefined,
      generate: jest.fn().mockResolvedValue(valid),
    };
    return {
      user,
      app,
      db,
      provider,
      service: new MatchService(db as unknown as PrismaService, provider),
    };
  }
  it('requires AI role, ownership, configuration and posting', async () => {
    const { user, app, provider, service } = fixture();
    user.role = 'user';
    await expect(service.preview('u', 'a')).rejects.toThrow(ForbiddenException);
    user.role = 'admin';
    await expect(service.preview('other', 'a')).rejects.toThrow(
      NotFoundException,
    );
    app.jobDescriptionMd = ' ';
    await expect(service.preview('u', 'a')).rejects.toThrow(
      BadRequestException,
    );
    provider.model = undefined;
    await expect(service.preview('u', 'a')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(provider.generate).not.toHaveBeenCalled();
  });
  it('publishes one reviewed pair and refuses replay', async () => {
    const { db, provider, service } = fixture();
    const review = await service.preview('u', 'a');
    expect(review.inputs.jobProfileMd).toBe('[email]');
    expect(provider.generate).not.toHaveBeenCalled();
    const result = await service.score('u', 'a', review);
    expect(result.matchScore).toBe(0);
    expect(result.scoreNotesMd).toBe(valid.scoreNotesMd);
    expect(db.applicationScoreRun.create.mock.calls).toMatchObject([
      [{ data: { inputs: review.inputs, score: 0 } }],
    ]);
    await expect(service.score('u', 'a', review)).rejects.toThrow(
      ConflictException,
    );
    expect(provider.generate).toHaveBeenCalledTimes(1);
  });
  it('counts failed attempts, including quota and timeout, without publication', async () => {
    const { service, provider, db } = fixture();
    provider.generate.mockRejectedValue(
      new ServiceUnavailableException('Timed out'),
    );
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(
        service.score('u', 'a', await service.preview('u', 'a')),
      ).rejects.toThrow(ServiceUnavailableException);
    }
    await expect(
      service.score('u', 'a', await service.preview('u', 'a')),
    ).rejects.toMatchObject({ status: 429 });
    expect(provider.generate).toHaveBeenCalledTimes(5);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects edits before and during generation without writing', async () => {
    const { user, app, db, provider, service } = fixture();
    const review = await service.preview('u', 'a');
    user.profileRevision = '2';
    await expect(service.score('u', 'a', review)).rejects.toThrow(
      ConflictException,
    );
    expect(provider.generate).not.toHaveBeenCalled();
    provider.generate.mockImplementation(() => {
      app.resume.revision = 'b';
      return valid;
    });
    await expect(
      service.score('u', 'a', await service.preview('u', 'a')),
    ).rejects.toThrow(ConflictException);
    expect(db.applicationScoreRun.create).not.toHaveBeenCalled();
    expect(db.application.update).not.toHaveBeenCalled();
  });
});
