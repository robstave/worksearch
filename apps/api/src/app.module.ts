import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CompaniesModule } from './companies/companies.module';
import { ApplicationsModule } from './applications/applications.module';
import { NotesModule } from './notes/notes.module';
import { InterviewsModule } from './interviews/interviews.module';
import { JobBoardsModule } from './job-boards/job-boards.module';
import { AdminModule } from './admin/admin.module';
import { EventsModule } from './events/events.module';
import { McpModule } from './mcp/mcp.module';
import { ResumesService } from './resumes/resumes.service';
import { ResumesController } from './resumes/resumes.controller';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    CompaniesModule,
    ApplicationsModule,
    JobBoardsModule,
    NotesModule,
    InterviewsModule,
    AdminModule,
    EventsModule,
    McpModule,
  ],
  controllers: [AppController, ResumesController],
  providers: [AppService, ResumesService],
})
export class AppModule {}
