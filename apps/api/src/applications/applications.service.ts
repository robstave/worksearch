import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { fingerprint } from './match.service';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AppState as PrismaAppState } from '@prisma/client';
import {
  CreateApplicationDto,
  UpdateApplicationDto,
  MoveApplicationDto,
  AppState,
  WorkLocationType,
} from './dto/application.dto';
import {
  HotInterviewListDto,
  TagDistributionDto,
  WorkLocationDistributionDto,
} from './dto/distribution.dto';

// State machine: allowed transitions
const ALLOWED_TRANSITIONS: Record<AppState, AppState[]> = {
  [AppState.INTERESTED]: [AppState.APPLIED, AppState.TRASH],
  [AppState.APPLIED]: [
    AppState.SCREENING,
    AppState.REJECTED,
    AppState.GHOSTED,
    AppState.TRASH,
  ],
  [AppState.SCREENING]: [
    AppState.INTERVIEW,
    AppState.REJECTED,
    AppState.GHOSTED,
    AppState.TRASH,
  ],
  [AppState.INTERVIEW]: [
    AppState.INTERVIEW_2,
    AppState.OFFER,
    AppState.REJECTED,
    AppState.GHOSTED,
    AppState.TRASH,
  ],
  [AppState.INTERVIEW_2]: [
    AppState.INTERVIEW_3,
    AppState.OFFER,
    AppState.REJECTED,
    AppState.GHOSTED,
    AppState.TRASH,
  ],
  [AppState.INTERVIEW_3]: [
    AppState.OFFER,
    AppState.REJECTED,
    AppState.GHOSTED,
    AppState.TRASH,
  ],
  [AppState.OFFER]: [
    AppState.ACCEPTED,
    AppState.DECLINED,
    AppState.REJECTED,
    AppState.GHOSTED,
  ],
  [AppState.ACCEPTED]: [], // terminal
  [AppState.DECLINED]: [], // terminal
  [AppState.REJECTED]: [], // terminal
  [AppState.GHOSTED]: [], // terminal
  [AppState.TRASH]: [], // terminal
};

const BOARD_STATES: AppState[] = [
  AppState.INTERESTED,
  AppState.APPLIED,
  AppState.SCREENING,
  AppState.INTERVIEW,
  AppState.INTERVIEW_2,
  AppState.INTERVIEW_3,
  AppState.OFFER,
  AppState.ACCEPTED,
  AppState.DECLINED,
  AppState.REJECTED,
  AppState.GHOSTED,
  AppState.TRASH,
];

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getBoardData(ownerId: string, limitPerState = 25) {
    const safeLimit = Math.max(1, Math.min(limitPerState, 100));

    const stateResults = await Promise.all(
      BOARD_STATES.map(async (state) => {
        const where = { ownerId, currentState: state as PrismaAppState };
        const [applications, total] = await Promise.all([
          this.prisma.application.findMany({
            where,
            include: {
              company: { select: { id: true, name: true } },
              transitions: {
                orderBy: { transitionedAt: 'desc' },
                take: 1,
              },
            },
            orderBy: { updatedAt: 'desc' },
            take: safeLimit,
          }),
          this.prisma.application.count({ where }),
        ]);

        return {
          state,
          total,
          items: applications.map((a) => ({
            id: a.id,
            company: { id: a.company.id, name: a.company.name },
            jobTitle: a.jobTitle,
            jobReqUrl: a.jobReqUrl,
            salaryRange: a.salaryRange,
            currentState: a.currentState,
            workLocation: a.workLocation,
            hot: a.hot,
            shady: a.shady,
            longShot: a.longShot,
            securityClearance: a.securityClearance,
            hotDate: a.hotDate?.toISOString() ?? null,
            tags: a.tagsList,
            lastTransitionAt:
              a.transitions[0]?.transitionedAt?.toISOString() ?? null,
            appliedAt: a.appliedAt?.toISOString() ?? null,
            createdAt: a.createdAt.toISOString(),
            updatedAt: a.updatedAt.toISOString(),
          })),
        };
      }),
    );

    return {
      limitPerState: safeLimit,
      columns: stateResults.reduce(
        (acc, col) => {
          acc[col.state] = {
            total: col.total,
            hasMore: col.total > col.items.length,
            items: col.items,
          };
          return acc;
        },
        {} as Record<
          AppState,
          {
            total: number;
            hasMore: boolean;
            items: (typeof stateResults)[number]['items'];
          }
        >,
      ),
    };
  }

  async findAll(
    ownerId: string,
    options: {
      state?: AppState;
      applicationId?: string;
      companyId?: string;
      tag?: string;
      search?: string;
      appliedDate?: string; // YYYY-MM-DD format
      sort?:
        | 'updatedAt'
        | 'company'
        | 'ageInState'
        | 'appliedAt'
        | 'jobTitle'
        | 'state'
        | 'workLocation'
        | 'hot';
      order?: 'asc' | 'desc';
      page?: number;
      limit?: number;
    } = {},
  ) {
    const {
      state,
      applicationId,
      companyId,
      tag,
      search,
      appliedDate,
      sort = 'updatedAt',
      order = 'desc',
      page = 1,
      limit = 20,
    } = options;

    const where: Prisma.ApplicationWhereInput = { ownerId };

    if (state) {
      where.currentState = state;
    }

    if (applicationId) {
      where.id = applicationId;
    }

    if (companyId) {
      where.companyId = companyId;
    }

    if (tag) {
      where.tags = {
        some: {
          tag: { name: tag },
        },
      };
    }

    if (search) {
      where.OR = [
        { jobTitle: { contains: search, mode: 'insensitive' } },
        { company: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    if (appliedDate) {
      // Filter for applications applied on this specific date
      const startOfDay = new Date(appliedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(appliedDate);
      endOfDay.setHours(23, 59, 59, 999);
      where.appliedAt = {
        gte: startOfDay,
        lte: endOfDay,
      };
    }

    let orderBy: Prisma.ApplicationFindManyArgs['orderBy'] = {
      updatedAt: order,
    };
    if (sort === 'company') {
      orderBy = { company: { name: order } };
    } else if (sort === 'appliedAt') {
      orderBy = { appliedAt: order };
    } else if (sort === 'jobTitle') {
      orderBy = { jobTitle: order };
    } else if (sort === 'state') {
      orderBy = { currentState: order };
    } else if (sort === 'workLocation') {
      orderBy = { workLocation: order };
    } else if (sort === 'updatedAt') {
      orderBy = { updatedAt: order };
    } else if (sort === 'hot') {
      // Sort by hot (true first) then by hotDate (most recent first)
      orderBy = [{ hot: 'desc' }, { hotDate: 'desc' }];
    }

    const skip = (page - 1) * limit;

    const [applications, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        omit: {
          otherNotesMd: true,
          jobDescriptionMd: true,
          scoreNotesMd: true,
        },
        include: {
          resume: { select: { revision: true } },
          company: { select: { id: true, name: true } },
          transitions: {
            orderBy: { transitionedAt: 'desc' },
            take: 1,
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.application.count({ where }),
    ]);

    const profile = applications.some((a) => a.matchScore != null)
      ? await this.prisma.user.findUniqueOrThrow({
          where: { id: ownerId },
          select: { profileRevision: true },
        })
      : null;
    return {
      items: applications.map((a) => ({
        matchScore: a.matchScore,
        matchStale:
          a.matchScore != null &&
          !!profile &&
          fingerprint(a, profile.profileRevision) !== a.matchFingerprint,
        id: a.id,
        company: { id: a.company.id, name: a.company.name },
        jobTitle: a.jobTitle,
        jobReqUrl: a.jobReqUrl,
        salaryRange: a.salaryRange,
        currentState: a.currentState,
        workLocation: a.workLocation,
        hot: a.hot,
        shady: a.shady,
        longShot: a.longShot,
        securityClearance: a.securityClearance,
        hotDate: a.hotDate?.toISOString() ?? null,
        tags: a.tagsList,
        lastTransitionAt:
          a.transitions[0]?.transitionedAt?.toISOString() ?? null,
        appliedAt: a.appliedAt?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, ownerId: string) {
    const app = await this.prisma.application.findFirst({
      where: { id, ownerId },
      include: {
        company: { select: { id: true, name: true } },
        transitions: {
          orderBy: { transitionedAt: 'desc' },
        },
        owner: { select: { profileRevision: true } },
        resume: { select: { revision: true } },
        applicationEvents: {
          orderBy: { at: 'asc' },
        },
      },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    return {
      id: app.id,
      resumeId: app.resumeId,
      company: { id: app.company.id, name: app.company.name },
      jobTitle: app.jobTitle,
      jobReqUrl: app.jobReqUrl,
      salaryRange: app.salaryRange,
      salaryRequirements: app.salaryRequirements,
      jobDescriptionMd: app.jobDescriptionMd,
      otherNotesMd: app.otherNotesMd,
      matchScore: app.matchScore,
      scoreNotesMd: app.scoreNotesMd,
      matchScoredAt: app.matchScoredAt,
      matchStale:
        app.matchScore != null &&
        fingerprint(app, app.owner.profileRevision) !== app.matchFingerprint,
      currentState: app.currentState,
      workLocation: app.workLocation,
      shady: app.shady,
      longShot: app.longShot,
      securityClearance: app.securityClearance,
      easyApply: app.easyApply,
      coverLetter: app.coverLetter,
      hot: app.hot,
      hotDate: app.hotDate?.toISOString() ?? null,
      tags: app.tagsList,
      transitions: app.transitions.map((t) => ({
        id: t.id,
        fromState: t.fromState,
        toState: t.toState,
        transitionedAt: t.transitionedAt.toISOString(),
        note: t.note,
      })),
      events: app.applicationEvents.map((e) => ({
        id: e.id,
        type: e.type,
        at: e.at.toISOString(),
        note: e.note,
      })),
      appliedAt: app.appliedAt?.toISOString() ?? null,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
    };
  }

  private async checkResume(
    resumeId: string | null | undefined,
    ownerId: string,
  ) {
    if (
      resumeId != null &&
      !(await this.prisma.resume.findFirst({
        where: { id: resumeId, ownerId },
        select: { id: true },
      }))
    )
      throw new NotFoundException('Resume not found');
  }

  async create(ownerId: string, dto: CreateApplicationDto) {
    await this.checkResume(dto.resumeId, ownerId);
    // Verify company exists and belongs to user
    const company = await this.prisma.company.findFirst({
      where: { id: dto.companyId, ownerId },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    const initialState = dto.initialState || AppState.INTERESTED;

    // Determine appliedAt: use provided date if given, else set to today if initialState is APPLIED, else null
    let appliedAt: Date | null = null;
    if (dto.appliedAt) {
      appliedAt = new Date(dto.appliedAt);
    } else if (initialState === AppState.APPLIED) {
      appliedAt = new Date();
    }

    const app = await this.prisma.application.create({
      data: {
        ownerId,
        resumeId: dto.resumeId,
        companyId: dto.companyId,
        jobTitle: dto.jobTitle,
        jobReqUrl: dto.jobReqUrl ?? null,
        salaryRange: dto.salaryRange?.trim() || null,
        salaryRequirements: dto.salaryRequirements?.trim() || null,
        workLocation: dto.workLocation ?? null,
        easyApply: dto.easyApply ?? false,
        shady: dto.shady ?? false,
        longShot: dto.longShot ?? false,
        securityClearance: dto.securityClearance ?? false,
        hot: dto.hot ?? false,
        hotDate: dto.hot ? new Date() : null,
        coverLetter: dto.coverLetter ?? false,
        jobDescriptionMd: dto.jobDescriptionMd ?? '',
        otherNotesMd: dto.otherNotesMd ?? '',
        currentState: initialState as PrismaAppState,
        appliedAt,
        transitions: {
          create: {
            fromState: null,
            toState: initialState as PrismaAppState,
            actorUserId: ownerId,
            transitionedAt: appliedAt ?? new Date(),
          },
        },
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    return {
      id: app.id,
      resumeId: app.resumeId,
      company: { id: app.company.id, name: app.company.name },
      jobTitle: app.jobTitle,
      jobReqUrl: app.jobReqUrl,
      salaryRange: app.salaryRange,
      salaryRequirements: app.salaryRequirements,
      jobDescriptionMd: app.jobDescriptionMd,
      otherNotesMd: app.otherNotesMd,
      currentState: app.currentState,
      workLocation: app.workLocation,
      shady: app.shady,
      longShot: app.longShot,
      securityClearance: app.securityClearance,
      hot: app.hot,
      hotDate: app.hotDate?.toISOString() ?? null,
      tags: app.tagsList,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
    };
  }

  async update(id: string, ownerId: string, dto: UpdateApplicationDto) {
    const app = await this.prisma.application.findFirst({
      where: { id, ownerId },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    await this.checkResume(dto.resumeId, ownerId);
    // Handle hot toggle: set hotDate when turning on, clear it when turning off
    let hotUpdate = {};
    if (dto.hot !== undefined) {
      if (dto.hot && !app.hot) {
        // Turning hot ON: set date
        hotUpdate = { hot: true, hotDate: new Date() };
      } else if (!dto.hot && app.hot) {
        // Turning hot OFF: clear date
        hotUpdate = { hot: false, hotDate: null };
      }
    }

    const updated = await this.prisma.application.update({
      where: { id, ownerId },
      data: {
        resumeId: dto.resumeId,
        ...(dto.jobTitle !== undefined && { jobTitle: dto.jobTitle }),
        ...(dto.jobReqUrl !== undefined && { jobReqUrl: dto.jobReqUrl }),
        ...(dto.salaryRange !== undefined && {
          salaryRange: dto.salaryRange?.trim() || null,
        }),
        ...(dto.salaryRequirements !== undefined && {
          salaryRequirements: dto.salaryRequirements?.trim() || null,
        }),
        otherNotesMd: dto.otherNotesMd,
        matchTextRevision:
          (dto.jobDescriptionMd !== undefined &&
            dto.jobDescriptionMd !== app.jobDescriptionMd) ||
          (dto.otherNotesMd !== undefined &&
            dto.otherNotesMd !== app.otherNotesMd)
            ? randomUUID()
            : undefined,
        ...(dto.jobDescriptionMd !== undefined && {
          jobDescriptionMd: dto.jobDescriptionMd,
        }),
        ...(dto.tags !== undefined && { tagsList: dto.tags }),
        ...(dto.workLocation !== undefined && {
          workLocation: dto.workLocation,
        }),
        ...(dto.easyApply !== undefined && { easyApply: dto.easyApply }),
        ...(dto.shady !== undefined && { shady: dto.shady }),
        ...(dto.longShot !== undefined && { longShot: dto.longShot }),
        ...(dto.securityClearance !== undefined && {
          securityClearance: dto.securityClearance,
        }),
        ...(dto.coverLetter !== undefined && { coverLetter: dto.coverLetter }),
        ...(dto.appliedAt !== undefined && {
          appliedAt: dto.appliedAt ? new Date(dto.appliedAt) : null,
        }),
        ...hotUpdate,
      },
      include: {
        company: { select: { id: true, name: true } },
      },
    });

    return {
      id: updated.id,
      resumeId: updated.resumeId,
      company: { id: updated.company.id, name: updated.company.name },
      jobTitle: updated.jobTitle,
      jobReqUrl: updated.jobReqUrl,
      salaryRange: updated.salaryRange,
      salaryRequirements: updated.salaryRequirements,
      currentState: updated.currentState,
      workLocation: updated.workLocation,
      hot: updated.hot,
      shady: updated.shady,
      longShot: updated.longShot,
      securityClearance: updated.securityClearance,
      hotDate: updated.hotDate?.toISOString() ?? null,
      tags: updated.tagsList,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async move(id: string, ownerId: string, dto: MoveApplicationDto) {
    const app = await this.prisma.application.findFirst({
      where: { id, ownerId },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    const currentState = app.currentState as AppState;
    const toState = dto.toState;

    // Check if transition is allowed
    const allowedNextStates = ALLOWED_TRANSITIONS[currentState];
    if (!allowedNextStates.includes(toState)) {
      throw new ConflictException(
        `Cannot transition from ${currentState} to ${toState}. Allowed: ${allowedNextStates.join(', ') || 'none (terminal state)'}`,
      );
    }

    // Create transition and update state
    const transition = await this.prisma.stateTransition.create({
      data: {
        applicationId: id,
        fromState: currentState as PrismaAppState,
        toState: toState as PrismaAppState,
        note: dto.note ?? null,
        actorUserId: ownerId,
        ...(dto.transitionedAt && {
          transitionedAt: new Date(dto.transitionedAt),
        }),
      },
    });

    await this.prisma.application.update({
      where: { id },
      data: {
        currentState: toState as PrismaAppState,
        // Set appliedAt when transitioning to APPLIED (only if not already set)
        ...(toState === AppState.APPLIED &&
          !app.appliedAt && { appliedAt: new Date() }),
      },
    });

    return {
      applicationId: id,
      fromState: currentState,
      toState: toState,
      transitionedAt: transition.transitionedAt.toISOString(),
    };
  }

  async updateTransition(
    transitionId: string,
    ownerId: string,
    dto: { transitionedAt?: string; note?: string },
  ) {
    // Verify the transition exists and belongs to this user's application
    const transition = await this.prisma.stateTransition.findFirst({
      where: {
        id: transitionId,
        application: { ownerId },
      },
    });

    if (!transition) {
      throw new NotFoundException('Transition not found');
    }

    return this.prisma.stateTransition.update({
      where: { id: transitionId },
      data: {
        ...(dto.transitionedAt && {
          transitionedAt: new Date(dto.transitionedAt),
        }),
        ...(dto.note !== undefined && { note: dto.note || null }),
      },
    });
  }

  async reset(id: string, ownerId: string) {
    // Verify the application exists and belongs to this user
    const app = await this.prisma.application.findFirst({
      where: { id, ownerId },
      include: {
        transitions: {
          orderBy: { transitionedAt: 'asc' },
        },
      },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    if (app.transitions.length === 0) {
      throw new BadRequestException('No transitions to reset');
    }

    // Keep only the first transition, delete the rest
    const firstTransition = app.transitions[0];
    const transitionsToDelete = app.transitions.slice(1).map((t) => t.id);

    if (transitionsToDelete.length > 0) {
      await this.prisma.stateTransition.deleteMany({
        where: {
          id: { in: transitionsToDelete },
        },
      });
    }

    // Update the application's current state to the first transition's toState
    await this.prisma.application.update({
      where: { id },
      data: {
        currentState: firstTransition.toState,
      },
    });

    return {
      applicationId: id,
      currentState: firstTransition.toState,
      remainingTransitions: 1,
      deletedTransitions: transitionsToDelete.length,
    };
  }

  async remove(id: string, ownerId: string) {
    const app = await this.prisma.application.findFirst({
      where: { id, ownerId },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    await this.prisma.application.delete({ where: { id } });
  }

  async getSankeyData(ownerId: string) {
    // Get all transitions for this user
    const transitions = await this.prisma.stateTransition.findMany({
      where: {
        application: { ownerId },
      },
      select: {
        fromState: true,
        toState: true,
      },
    });

    // Also include applications that never transitioned (stuck in INTERESTED)
    const applications = await this.prisma.application.findMany({
      where: { ownerId },
      select: {
        currentState: true,
        transitions: { select: { id: true } },
      },
    });

    // Count transitions
    const transitionCounts = new Map<string, number>();

    // Add explicit transitions
    for (const t of transitions) {
      const key = `${t.fromState || 'START'}->${t.toState}`;
      transitionCounts.set(key, (transitionCounts.get(key) || 0) + 1);
    }

    // Add implicit "START" transitions for apps with no transitions
    for (const app of applications) {
      if (app.transitions.length === 0) {
        const key = `START->${app.currentState}`;
        transitionCounts.set(key, (transitionCounts.get(key) || 0) + 1);
      }
    }

    // Build nodes and links
    const nodeSet = new Set<string>();
    const links: Array<{ source: string; target: string; value: number }> = [];

    for (const [key, count] of transitionCounts.entries()) {
      const [source, target] = key.split('->');
      nodeSet.add(source);
      nodeSet.add(target);
      links.push({ source, target, value: count });
    }

    const nodes = Array.from(nodeSet).map((name) => ({ name }));
    const nodeIndexMap = new Map(nodes.map((n, i) => [n.name, i]));

    const indexedLinks = links.map((link) => ({
      source: nodeIndexMap.get(link.source)!,
      target: nodeIndexMap.get(link.target)!,
      value: link.value,
    }));

    return {
      nodes,
      links: indexedLinks,
    };
  }

  async getDashboardStats(ownerId: string) {
    // Count applications that ever reached APPLIED (check transitions where toState = APPLIED)
    const appliedCount = await this.prisma.application.count({
      where: {
        ownerId,
        OR: [
          { currentState: 'APPLIED' },
          {
            transitions: {
              some: { toState: 'APPLIED' },
            },
          },
        ],
      },
    });

    // Count applications that ever reached SCREENING or beyond (interview process started)
    const interviewedCount = await this.prisma.application.count({
      where: {
        ownerId,
        OR: [
          {
            currentState: {
              in: ['SCREENING', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'DECLINED'],
            },
          },
          {
            transitions: {
              some: {
                toState: {
                  in: [
                    'SCREENING',
                    'INTERVIEW',
                    'OFFER',
                    'ACCEPTED',
                    'DECLINED',
                  ],
                },
              },
            },
          },
        ],
      },
    });

    // Count applications currently in terminal "passed on" states
    const passedOnCount = await this.prisma.application.count({
      where: {
        ownerId,
        currentState: { in: ['REJECTED', 'GHOSTED', 'DECLINED'] },
      },
    });

    return {
      applied: appliedCount,
      interviewed: interviewedCount,
      passedOn: passedOnCount,
    };
  }

  async getDailyTimeline(ownerId: string, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days + 1);
    startDate.setHours(0, 0, 0, 0);

    // Get applications with appliedAt in the date range
    const applications = await this.prisma.application.findMany({
      where: {
        ownerId,
        appliedAt: { gte: startDate },
      },
      select: {
        appliedAt: true,
        company: {
          select: {
            name: true,
          },
        },
      },
    });

    // Create a map of date -> { count, companies }
    const dataByDate = new Map<
      string,
      { count: number; companies: string[] }
    >();

    // Initialize all days with 0
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split('T')[0];
      dataByDate.set(key, { count: 0, companies: [] });
    }

    // Count applications per day by appliedAt and collect company names
    for (const app of applications) {
      if (app.appliedAt) {
        const key = app.appliedAt.toISOString().split('T')[0];
        const data = dataByDate.get(key) || { count: 0, companies: [] };
        data.count += 1;
        data.companies.push(app.company.name);
        dataByDate.set(key, data);
      }
    }

    // Convert to array sorted by date
    const timeline = Array.from(dataByDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, data]) => ({
        date,
        count: data.count,
        companies: data.companies,
      }));

    return { timeline };
  }

  async cleanHot(ownerId: string) {
    // Un-hot applications where hotDate is older than 1 month
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const result = await this.prisma.application.updateMany({
      where: {
        ownerId,
        hot: true,
        hotDate: { lt: oneMonthAgo },
      },
      data: {
        hot: false,
        hotDate: null,
      },
    });

    return { cleaned: result.count };
  }

  async getSwimlaneData(ownerId: string) {
    const applications = await this.prisma.application.findMany({
      where: {
        ownerId,
        // Exclude INTERESTED-only and TRASH
        currentState: { notIn: ['INTERESTED', 'TRASH'] },
        appliedAt: { not: null },
      },
      include: {
        company: { select: { name: true } },
        transitions: {
          orderBy: { transitionedAt: 'asc' },
          select: {
            fromState: true,
            toState: true,
            transitionedAt: true,
          },
        },
      },
      orderBy: { appliedAt: 'asc' },
    });

    return applications.map((app) => ({
      id: app.id,
      company: app.company.name,
      jobTitle: app.jobTitle,
      appliedAt: app.appliedAt!.toISOString(),
      currentState: app.currentState,
      transitions: app.transitions.map((t) => ({
        fromState: t.fromState,
        toState: t.toState,
        date: t.transitionedAt.toISOString(),
      })),
    }));
  }

  async getWorkLocationDistribution(
    ownerId: string,
  ): Promise<WorkLocationDistributionDto> {
    const grouped = await this.prisma.application.groupBy({
      by: ['workLocation'],
      where: { ownerId },
      _count: { _all: true },
    });

    const items = grouped
      .map((row) => ({
        location: (row.workLocation ?? 'UNSPECIFIED') as
          | WorkLocationType
          | 'UNSPECIFIED',
        count: row._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    const total = items.reduce((sum, item) => sum + item.count, 0);

    return { items, total };
  }

  async getTagDistribution(
    ownerId: string,
    limit = 25,
  ): Promise<TagDistributionDto> {
    const safeLimit = Math.max(1, Math.min(limit, 100));

    const applications = await this.prisma.application.findMany({
      where: { ownerId },
      select: { tagsList: true },
    });

    const counts = new Map<string, number>();
    for (const app of applications) {
      for (const rawTag of app.tagsList) {
        const tag = rawTag.trim();
        if (!tag) continue;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }

    const items = Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, safeLimit);

    return {
      items,
      totalTags: counts.size,
    };
  }

  async getHotInterviews(ownerId: string): Promise<HotInterviewListDto> {
    const items = await this.prisma.application.findMany({
      where: {
        ownerId,
        hot: true,
        currentState: { in: ['INTERVIEW', 'INTERVIEW_2', 'INTERVIEW_3'] },
      },
      select: {
        id: true,
        jobTitle: true,
        appliedAt: true,
        hotDate: true,
        company: { select: { name: true } },
      },
      orderBy: [{ hotDate: 'desc' }, { updatedAt: 'desc' }],
    });

    return {
      items: items.map((item) => ({
        id: item.id,
        company: item.company.name,
        jobTitle: item.jobTitle,
        appliedAt: item.appliedAt?.toISOString() ?? null,
        hotDate: item.hotDate?.toISOString() ?? null,
      })),
      total: items.length,
    };
  }
}
