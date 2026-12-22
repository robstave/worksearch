import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

const TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

type McpTokenRow = {
  id: string;
  name: string;
  permission: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

@Injectable()
export class McpTokensService {
  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: string, name: string, permission: 'read' | 'write') {
    const secret = `ws_mcp_${randomBytes(32).toString('base64url')}`;
    const [token] = await this.prisma.$queryRaw<McpTokenRow[]>`
      INSERT INTO "McpToken" ("id", "ownerId", "name", "digest", "permission", "expiresAt")
      VALUES (${`cmcp${randomBytes(16).toString('hex')}`}, ${ownerId}, ${name.trim()}, ${this.digest(secret)}, ${permission}, ${new Date(Date.now() + TOKEN_LIFETIME_MS)})
      RETURNING "id", "name", "permission", "createdAt", "expiresAt", "revokedAt"
    `;
    return { ...this.toPublic(token), token: secret };
  }

  async list(ownerId: string) {
    const tokens = await this.prisma.$queryRaw<McpTokenRow[]>`
      SELECT "id", "name", "permission", "createdAt", "expiresAt", "revokedAt"
      FROM "McpToken" WHERE "ownerId" = ${ownerId}
      ORDER BY "createdAt" DESC, "id" ASC
    `;
    return tokens.map((token) => this.toPublic(token));
  }

  async revoke(ownerId: string, id: string) {
    const [token] = await this.prisma.$queryRaw<
      Array<{ id: string; revokedAt: Date | null }>
    >`
      SELECT "id", "revokedAt" FROM "McpToken" WHERE "id" = ${id} AND "ownerId" = ${ownerId} LIMIT 1
    `;
    if (!token) throw new NotFoundException('MCP token not found');
    if (!token.revokedAt) {
      await this.prisma
        .$executeRaw`UPDATE "McpToken" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "id" = ${id} AND "ownerId" = ${ownerId} AND "revokedAt" IS NULL`;
    }
  }

  async authenticate(secret: string, required: 'read' | 'write' = 'read') {
    const [token] = await this.prisma.$queryRaw<
      Array<McpTokenRow & { ownerId: string }>
    >`
      SELECT t."id", t."name", t."permission", t."createdAt", t."expiresAt", t."revokedAt", u."id" AS "ownerId"
      FROM "McpToken" t INNER JOIN "User" u ON u."id" = t."ownerId"
      WHERE t."digest" = ${this.digest(secret)} LIMIT 1
    `;
    if (!token || token.revokedAt || token.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid MCP token');
    }
    if (required === 'write' && token.permission !== 'write') {
      throw new ForbiddenException('MCP token lacks write access');
    }
    return {
      ownerId: token.ownerId,
      tokenId: token.id,
      permission: token.permission as 'read' | 'write',
    };
  }

  private digest(secret: string) {
    return createHash('sha256').update(secret).digest('hex');
  }

  private toPublic(token: {
    id: string;
    name: string;
    permission: string;
    createdAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
  }) {
    return {
      id: token.id,
      name: token.name,
      permission: token.permission,
      createdAt: token.createdAt.toISOString(),
      expiresAt: token.expiresAt.toISOString(),
      revokedAt: token.revokedAt?.toISOString() ?? null,
    };
  }
}
