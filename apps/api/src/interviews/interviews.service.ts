import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInterviewDto, UpdateInterviewDto } from './dto/interview.dto';

const omit = { ownerId: true } as const;

@Injectable()
export class InterviewsService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    ownerId: string,
    search?: string,
    sort?: string,
    order?: string,
  ) {
    const items = await this.prisma.interview.findMany({
      where: { ownerId, title: { contains: search, mode: 'insensitive' } },
      orderBy: {
        [sort === 'updatedAt' ? 'updatedAt' : 'title']:
          order === 'desc' ? 'desc' : 'asc',
      },
      omit,
    });
    return { items };
  }

  async findOne(id: string, ownerId: string) {
    const item = await this.prisma.interview.findUnique({
      where: { id, ownerId },
      omit,
    });
    if (!item) throw new NotFoundException('Interview not found');
    return item;
  }

  create(
    ownerId: string,
    { title, storyMd, notesMd, tags }: CreateInterviewDto,
  ) {
    return this.prisma.interview.create({
      data: { ownerId, title: title.trim(), storyMd, notesMd, tags },
      omit,
    });
  }

  update(
    id: string,
    ownerId: string,
    { title, storyMd, notesMd, tags }: UpdateInterviewDto,
  ) {
    return this.prisma.interview
      .update({
        where: { id, ownerId },
        data: { title: title?.trim(), storyMd, notesMd, tags },
        omit,
      })
      .catch(handleMissing);
  }

  async remove(id: string, ownerId: string) {
    await this.prisma.interview
      .delete({ where: { id, ownerId } })
      .catch(handleMissing);
  }
}

function handleMissing(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  ) {
    throw new NotFoundException('Interview not found');
  }
  throw error;
}
