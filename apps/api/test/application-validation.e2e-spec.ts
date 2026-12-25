import type { App } from 'supertest/types';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Application request validation', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    // Invalid requests must be rejected before persistence.
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, { session: { userId: 'test-owner' } });
      next();
    });
    await app.init();
  });

  afterAll(() => app.close());

  it.each([
    [
      'numeric salary',
      { companyId: 'company-1', jobTitle: 'Job', salary: 42 },
      'salary',
    ],
    [
      'numeric range',
      { companyId: 'company-1', jobTitle: 'Job', salaryRange: 42 },
      'salaryRange',
    ],
    ['missing company ID', { jobTitle: 'Engineer' }, 'companyId'],
    ['empty job title', { companyId: 'company-1', jobTitle: '' }, 'jobTitle'],
    [
      'unsupported initial state',
      { companyId: 'company-1', jobTitle: 'Engineer', initialState: 'PENDING' },
      'initialState',
    ],
  ] as const)(
    'rejects a create request with %s',
    async (_label, body, field) => {
      const response = await request(app.getHttpServer())
        .post('/api/applications')
        .send(body)
        .expect(400);

      expect(response.body).toHaveProperty(
        'message',
        expect.arrayContaining([expect.stringContaining(field)]),
      );
    },
  );

  it.each([
    ['numeric salary', { salary: 42 }, 'salary'],
    ['numeric range', { salaryRange: 42 }, 'salaryRange'],
    ['a scalar tag', { tags: 'remote' }, 'tags'],
    ['a non-string tag', { tags: ['remote', 42] }, 'tags'],
    ['a string flag', { hot: 'false' }, 'hot'],
    ['a malformed date', { appliedAt: 'next week' }, 'appliedAt'],
  ] as const)('rejects an update with %s', async (_label, body, field) => {
    const response = await request(app.getHttpServer())
      .patch('/api/applications/application-1')
      .send(body)
      .expect(400);

    expect(response.body).toHaveProperty(
      'message',
      expect.arrayContaining([expect.stringContaining(field)]),
    );
  });
});
