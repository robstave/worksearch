import { AppState } from '../applications/dto/application.dto';
import { CalendarEventType } from '../events/dto/event.dto';
import {
  BadRequestException,
  Controller,
  HttpException,
  ForbiddenException,
  Get,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { CompaniesService } from '../companies/companies.service';
import { ApplicationsService } from '../applications/applications.service';
import { JobBoardsService } from '../job-boards/job-boards.service';
import { EventsService } from '../events/events.service';
import { PrismaService } from '../prisma/prisma.service';
import { McpTokensService } from './mcp-tokens.service';

type SessionPrincipal = {
  ownerId: string;
  tokenId: string;
  permission: 'read' | 'write';
};
const sessions = new Map<string, SessionPrincipal>();
const states = Object.values(AppState);
const eventTypes = Object.values(CalendarEventType);

const readTools = [
  {
    name: 'get_companies',
    description: 'List owned companies and application summaries.',
    inputSchema: {
      type: 'object',
      properties: {
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_applications_by_company',
    description: 'List applications for an owned company.',
    inputSchema: {
      type: 'object',
      properties: {
        companyId: { type: 'string', minLength: 1 },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['companyId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_applications_by_date_range',
    description: 'List applications by applied date using UTC calendar days.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string' },
        to: { type: 'string' },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_report',
    description: 'Group applications by company for an applied date range.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string' },
        to: { type: 'string' },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_job_boards',
    description: 'List saved job boards.',
    inputSchema: {
      type: 'object',
      properties: {
        search: { type: 'string' },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_calendar_events',
    description: 'List calendar events in an inclusive UTC date range.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string' },
        to: { type: 'string' },
        companyId: { type: 'string' },
        applicationId: { type: 'string' },
        type: { type: 'string', enum: eventTypes },
        page: { type: 'integer', minimum: 1 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_application_statuses',
    description: 'Return the application status catalog.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
] as const;
const writeTools = [
  {
    name: 'update_company',
    description: 'Update selected fields of an owned company.',
    inputSchema: {
      type: 'object',
      properties: {
        companyId: { type: 'string' },
        name: { type: 'string' },
        website: { type: 'string' },
        star: { type: 'boolean' },
        revisit: { type: 'boolean' },
      },
      required: ['companyId'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_job_board',
    description: 'Create a job board bookmark.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        link: { type: 'string' },
        notesMd: { type: 'string' },
        starred: { type: 'boolean' },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_job_board',
    description: 'Update an owned job board.',
    inputSchema: {
      type: 'object',
      properties: {
        jobBoardId: { type: 'string' },
        name: { type: 'string' },
        link: { type: 'string' },
        notesMd: { type: 'string' },
        starred: { type: 'boolean' },
      },
      required: ['jobBoardId'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_calendar_event',
    description: 'Create one calendar event.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        scheduledAt: { type: 'string' },
        type: { type: 'string', enum: eventTypes },
        notesMd: { type: 'string' },
        confirmed: { type: 'boolean' },
        companyId: { type: 'string' },
        applicationId: { type: 'string' },
      },
      required: ['title', 'scheduledAt'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_application_status',
    description: 'Move an owned application to an allowed next status.',
    inputSchema: {
      type: 'object',
      properties: {
        applicationId: { type: 'string' },
        toState: { type: 'string', enum: states },
        when: { type: 'string' },
      },
      required: ['applicationId', 'toState'],
      additionalProperties: false,
    },
  },
] as const;

type PropertySchema = {
  type: 'string' | 'integer' | 'boolean';
  enum?: readonly string[];
  minLength?: number;
  minimum?: number;
  maximum?: number;
};
type InputSchema = {
  properties: Record<string, PropertySchema>;
  required?: readonly string[];
};

// Derive the dispatch types from the same descriptors used for discovery and validation.
type PropertyValue<P> = P extends { enum: readonly (infer V)[] }
  ? V
  : P extends { type: 'integer' }
    ? number
    : P extends { type: 'boolean' }
      ? boolean
      : string;
type ToolArgs<S extends InputSchema> = {
  [K in keyof S['properties']]?: PropertyValue<S['properties'][K]>;
} & (S extends { required: readonly (infer K)[] }
  ? {
      [Key in K & keyof S['properties']]-?: PropertyValue<S['properties'][Key]>;
    }
  : unknown);
type ToolCall<T> = T extends {
  name: infer Name;
  inputSchema: infer S extends InputSchema;
}
  ? { name: Name; args: ToolArgs<S> }
  : never;
type WriteCall = ToolCall<(typeof writeTools)[number]>;
type ReadCall = ToolCall<(typeof readTools)[number]>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWrite(call: ReadCall | WriteCall): call is WriteCall {
  return writeTools.some((tool) => tool.name === call.name);
}

@Controller()
export class McpController {
  constructor(
    private readonly tokens: McpTokensService,
    private readonly companies: CompaniesService,
    private readonly applications: ApplicationsService,
    private readonly jobBoards: JobBoardsService,
    private readonly events: EventsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('mcp')
  async get(@Req() req: Request) {
    await this.authenticateRequest(req);
    this.assertOrigin(req);
    throw new HttpException(
      'GET streaming is not enabled',
      HttpStatus.METHOD_NOT_ALLOWED,
    );
  }

  @Post('mcp')
  async post(@Req() req: Request, @Res() res: Response) {
    const principal = await this.authenticateRequest(req);
    this.assertOrigin(req);
    const body: unknown = req.body;
    if (
      !isRecord(body) ||
      typeof body.jsonrpc !== 'string' ||
      body.jsonrpc !== '2.0' ||
      typeof body.method !== 'string'
    ) {
      throw new BadRequestException('Invalid JSON-RPC message');
    }
    const sessionId = req.header('mcp-session-id');
    if (!sessionId && body.method !== 'initialize')
      throw new UnauthorizedException('MCP session required');
    if (sessionId) {
      const existing = sessions.get(sessionId);
      if (
        !existing ||
        existing.ownerId !== principal.ownerId ||
        existing.tokenId !== principal.tokenId
      ) {
        throw new UnauthorizedException('Invalid MCP session');
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('MCP-Protocol-Version', '2025-11-25');
    try {
      let result: unknown;
      if (body.method === 'initialize') {
        const id = randomUUID();
        sessions.set(id, principal);
        res.setHeader('MCP-Session-Id', id);
        result = {
          protocolVersion: '2025-11-25',
          capabilities: { tools: {} },
          serverInfo: { name: 'worksearch', version: '1.0.0' },
        };
      } else if (body.method === 'notifications/initialized') {
        return res.status(202).end();
      } else if (body.method === 'ping') {
        result = {};
      } else if (body.method === 'tools/list') {
        result = {
          tools:
            principal.permission === 'write'
              ? [...readTools, ...writeTools]
              : readTools,
        };
      } else if (body.method === 'tools/call') {
        const params = isRecord(body.params) ? body.params : {};
        const toolResult = await this.callTool(principal, {
          name: params.name,
          args: params.arguments ?? {},
        });
        result = {
          content: [{ type: 'text', text: JSON.stringify(toolResult) }],
          structuredContent: toolResult,
        };
      } else {
        return res.status(200).json({
          jsonrpc: '2.0',
          id: body.id ?? null,
          error: { code: -32601, message: 'Method not found' },
        });
      }
      if (body.id === undefined) return res.status(202).end();
      return res.json({ jsonrpc: '2.0', id: body.id, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Tool failed';
      const status = error instanceof HttpException ? error.getStatus() : 500;
      const safeMessage =
        status === 400
          ? message
          : status === 401
            ? 'Authentication required'
            : status === 403
              ? 'Access denied'
              : status === 404
                ? 'Record not found'
                : status === 409
                  ? 'Request conflicts with current data'
                  : 'Tool unavailable';
      return res.json({
        jsonrpc: '2.0',
        id: body.id ?? null,
        result: {
          isError: true,
          content: [{ type: 'text', text: safeMessage }],
        },
      });
    }
  }

  private async callTool(
    principal: SessionPrincipal,
    call: { name: unknown; args: unknown },
  ) {
    this.validateCall(call);
    if (isWrite(call)) {
      if (principal.permission !== 'write')
        throw new ForbiddenException('MCP token lacks write access');
      return this.mutate(principal.ownerId, call);
    }
    const { name, args } = call;
    const page = 'page' in args ? (args.page ?? 1) : 1;
    const limit = 'limit' in args ? (args.limit ?? 20) : 20;
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      throw new BadRequestException('Invalid page or limit');
    if (name === 'get_companies') {
      const result = await this.companies.findAll(
        principal.ownerId,
        undefined,
        undefined,
        undefined,
        'name',
        'asc',
        page,
        limit,
      );
      return {
        ...result,
        items: result.items.map((company) => ({
          id: company.id,
          name: company.name,
        })),
      };
    }
    if (name === 'get_applications_by_company') {
      if (typeof args.companyId !== 'string' || !args.companyId.trim())
        throw new BadRequestException('companyId is required');
      const rows = await this.prisma.application.findMany({
        where: {
          ownerId: principal.ownerId,
          companyId: args.companyId,
          company: { ownerId: principal.ownerId },
        },
        include: { company: { select: { id: true, name: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      const items = rows.map((row) => ({
        id: row.id,
        jobTitle: row.jobTitle,
        appliedAt: row.appliedAt?.toISOString() ?? null,
        currentState: row.currentState,
      }));
      return this.page(items, page, limit);
    }
    if (name === 'get_applications_by_date_range' || name === 'get_report') {
      const { from, to } = this.dateRange(args.from, args.to);
      const rows = await this.prisma.application.findMany({
        where: { ownerId: principal.ownerId, appliedAt: { gte: from, lt: to } },
        include: { company: { select: { id: true, name: true } } },
        orderBy: [
          { company: { name: 'asc' } },
          { companyId: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
      });
      const summaries = rows.map((row) => ({
        id: row.id,
        jobTitle: row.jobTitle,
        appliedAt: row.appliedAt?.toISOString() ?? null,
        currentState: row.currentState,
        company: { id: row.company.id, name: row.company.name },
      }));
      if (name === 'get_applications_by_date_range')
        return this.page(summaries, page, limit);
      const paged = this.page(summaries, page, limit);
      type Summary = (typeof summaries)[number];
      const groups = new Map<
        string,
        Summary['company'] & { applications: Omit<Summary, 'company'>[] }
      >();
      for (const row of paged.items) {
        let group = groups.get(row.company.id);
        if (!group) {
          group = {
            id: row.company.id,
            name: row.company.name,
            applications: [],
          };
          groups.set(row.company.id, group);
        }
        group.applications.push({
          id: row.id,
          jobTitle: row.jobTitle,
          appliedAt: row.appliedAt,
          currentState: row.currentState,
        });
      }
      return { ...paged, items: [...groups.values()] };
    }
    if (name === 'get_job_boards') {
      const result = await this.jobBoards.findAll(
        principal.ownerId,
        args.search,
        'starred',
        'desc',
      );
      return this.page(result.items, page, limit);
    }
    if (name === 'get_calendar_events') {
      const { from, to } = this.dateRange(args.from, args.to);
      const result = await this.events.findAll(principal.ownerId, {
        from: from.toISOString(),
        to: new Date(to.getTime() - 1).toISOString(),
        companyId: args.companyId,
        applicationId: args.applicationId,
        type: args.type,
      });
      return this.page(
        [...result.items].sort(
          (a, b) =>
            a.scheduledAt.localeCompare(b.scheduledAt) ||
            a.id.localeCompare(b.id),
        ),
        page,
        limit,
      );
    }
    if (name === 'get_application_statuses') return { items: states };
    throw new BadRequestException('Unknown tool');
  }

  private async mutate(ownerId: string, { name, args }: WriteCall) {
    if (name === 'update_company') {
      const { companyId, ...changes } = args;
      if (!companyId || !Object.keys(changes).length)
        throw new BadRequestException(
          'companyId and at least one change are required',
        );
      const updated = await this.companies.update(companyId, ownerId, changes);
      return {
        id: updated.id,
        name: updated.name,
        website: updated.website,
        star: updated.star,
        revisit: updated.revisit,
      };
    }
    if (name === 'create_job_board') {
      const created = await this.jobBoards.create(ownerId, args);
      return {
        id: created.id,
        name: created.name,
        link: created.link,
        notesMd: created.notesMd,
        starred: created.starred,
      };
    }
    if (name === 'update_job_board') {
      const { jobBoardId, ...changes } = args;
      if (!jobBoardId || !Object.keys(changes).length)
        throw new BadRequestException(
          'jobBoardId and at least one change are required',
        );
      const updated = await this.jobBoards.update(jobBoardId, ownerId, changes);
      return {
        id: updated.id,
        name: updated.name,
        link: updated.link,
        notesMd: updated.notesMd,
        starred: updated.starred,
      };
    }
    if (name === 'create_calendar_event') {
      if (!!args.companyId === !!args.applicationId)
        throw new BadRequestException(
          'Supply exactly one of companyId or applicationId',
        );
      const event = await this.events.create(ownerId, {
        ...args,
        scheduledAt: this.rfc3339(args.scheduledAt),
        createFollowUp: false,
      });
      return {
        id: event.id,
        title: event.title,
        scheduledAt: event.scheduledAt,
        type: event.type,
        notesMd: event.notesMd,
        confirmed: event.confirmed,
        companyId: event.companyId,
        applicationId: event.applicationId,
      };
    }
    if (name === 'update_application_status') {
      if (
        !states.includes(args.toState) ||
        typeof args.applicationId !== 'string'
      )
        throw new BadRequestException('Invalid applicationId or toState');
      let transitionedAt: string | undefined;
      if (args.when && args.when !== 'today')
        transitionedAt = this.rfc3339(args.when);
      else if (args.when === 'today') {
        const user = await this.prisma.user.findUnique({
          where: { id: ownerId },
          select: { timezone: true },
        });
        if (!user) throw new UnauthorizedException('User not found');
        const now = new Date();
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: user.timezone }).format(
            now,
          );
        } catch {
          throw new BadRequestException(
            'User timezone is unavailable or invalid; provide an explicit timestamp',
          );
        }
        transitionedAt = now.toISOString();
      }
      return this.applications.move(args.applicationId, ownerId, {
        toState: args.toState,
        transitionedAt,
      });
    }
    throw new BadRequestException('Unknown tool');
  }

  private page<T>(items: T[], page: number, limit: number) {
    const start = (page - 1) * limit;
    return {
      items: items.slice(start, start + limit),
      total: items.length,
      page,
      limit,
      totalPages: Math.ceil(items.length / limit),
    };
  }

  private dateRange(fromValue: unknown, toValue: unknown) {
    const valid = (value: unknown): value is string =>
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
      new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
    if (!valid(fromValue) || !valid(toValue) || fromValue > toValue)
      throw new BadRequestException(
        'from and to must be real YYYY-MM-DD dates with from <= to',
      );
    return {
      from: new Date(`${fromValue}T00:00:00.000Z`),
      to: new Date(new Date(`${toValue}T00:00:00.000Z`).getTime() + 86400000),
    };
  }

  private rfc3339(value: unknown) {
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
      Number.isNaN(Date.parse(value))
    )
      throw new BadRequestException(
        'Timestamp must be RFC 3339 with an offset',
      );
    const calendarDate = value.slice(0, 10);
    if (
      new Date(`${calendarDate}T00:00:00.000Z`).toISOString().slice(0, 10) !==
      calendarDate
    )
      throw new BadRequestException(
        'Timestamp must contain a real calendar date',
      );
    return new Date(value).toISOString();
  }

  private validateCall(call: {
    name: unknown;
    args: unknown;
  }): asserts call is ReadCall | WriteCall {
    const { name, args } = call;
    if (!isRecord(args))
      throw new BadRequestException('Arguments must be an object');
    const descriptor = [...readTools, ...writeTools].find(
      (tool) => tool.name === name,
    );
    if (!descriptor) throw new BadRequestException('Unknown tool');
    const schema: InputSchema = descriptor.inputSchema;
    const properties = schema.properties;
    for (const key of Object.keys(args)) {
      if (!Object.prototype.hasOwnProperty.call(properties, key))
        throw new BadRequestException(`Unknown input: ${key}`);
    }
    for (const key of schema.required ?? []) {
      if (!(key in args)) throw new BadRequestException(`${key} is required`);
    }
    for (const [key, value] of Object.entries(args)) {
      const property = properties[key];
      if (
        property.type === 'string' &&
        (typeof value !== 'string' ||
          (property.minLength && value.length < property.minLength))
      )
        throw new BadRequestException(`${key} must be a string`);
      if (
        property.type === 'integer' &&
        (typeof value !== 'number' ||
          !Number.isInteger(value) ||
          (property.minimum && value < property.minimum) ||
          (property.maximum && value > property.maximum))
      )
        throw new BadRequestException(`${key} must be an integer in range`);
      if (property.type === 'boolean' && typeof value !== 'boolean')
        throw new BadRequestException(`${key} must be a boolean`);
      if (
        property.enum &&
        (typeof value !== 'string' || !property.enum.includes(value))
      )
        throw new BadRequestException(`${key} has an unsupported value`);
      if (
        ['companyId', 'applicationId', 'jobBoardId', 'name', 'title'].includes(
          key,
        ) &&
        typeof value === 'string' &&
        !value.trim()
      )
        throw new BadRequestException(`${key} must be nonblank`);
      if (
        ['website', 'link'].includes(key) &&
        typeof value === 'string' &&
        value !== ''
      ) {
        let parsed: URL;
        try {
          parsed = new URL(value);
        } catch {
          throw new BadRequestException(
            `${key} must be an absolute HTTP(S) URL`,
          );
        }
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
          throw new BadRequestException(
            `${key} must be an absolute HTTP(S) URL`,
          );
      }
    }
  }

  private async authenticateRequest(req: Request) {
    const match = /^Bearer\s+(\S+)$/i.exec(req.header('authorization') ?? '');
    if (!match) throw new UnauthorizedException('Bearer token required');
    return this.tokens.authenticate(match[1]);
  }

  private assertOrigin(req: Request) {
    const origin = req.header('origin');
    const allowedOrigins = (process.env.MCP_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (origin && !allowedOrigins.includes(origin))
      throw new HttpException('Origin not allowed', HttpStatus.FORBIDDEN);
  }
}
