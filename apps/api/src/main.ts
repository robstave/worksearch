import { NestFactory } from '@nestjs/core';
import { ValidationPipe, RequestMethod } from '@nestjs/common';
import { json } from 'express';
import session from 'express-session';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  // A mask character can require three bytes per original ASCII character.
  app.use(json({ limit: '256kb' }));
  const isProduction = process.env.NODE_ENV === 'production';
  const appSecret = process.env.APP_SECRET;

  if (isProduction && !appSecret) {
    throw new Error('APP_SECRET must be set in production');
  }

  app.setGlobalPrefix('api', {
    exclude: [{ path: 'mcp', method: RequestMethod.ALL }],
  });

  const allowedOrigins = [
    process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    ...(process.env.MCP_ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ];
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ['MCP-Session-Id', 'MCP-Protocol-Version'],
  });

  app.use(
    session({
      secret: appSecret || 'dev-secret-change-me',
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
