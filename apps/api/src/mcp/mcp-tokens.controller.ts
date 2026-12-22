import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { McpTokensService } from './mcp-tokens.service';

@Controller('mcp-tokens')
@UseGuards(AuthGuard)
export class McpTokensController {
  constructor(private readonly tokens: McpTokensService) {}

  @Post()
  async create(
    @Req() req: Request,
    @Body() body: { name?: unknown; permission?: unknown } = {},
    @Res({ passthrough: true }) res: Response,
  ) {
    if (
      !body ||
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.length > 80
    ) {
      throw new BadRequestException(
        'Name must be a nonblank string up to 80 characters',
      );
    }
    const permission = body.permission ?? 'read';
    if (permission !== 'read' && permission !== 'write') {
      throw new BadRequestException('Permission must be read or write');
    }
    res.setHeader('Cache-Control', 'no-store');
    return this.tokens.create(
      (req.session as any).userId,
      body.name,
      permission,
    );
  }

  @Get()
  list(@Req() req: Request) {
    return this.tokens.list((req.session as any).userId);
  }

  @Delete(':id')
  async revoke(@Req() req: Request, @Param('id') id: string) {
    await this.tokens.revoke((req.session as any).userId, id);
    return { ok: true };
  }
}
