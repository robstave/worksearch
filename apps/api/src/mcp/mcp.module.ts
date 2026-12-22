import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CompaniesModule } from '../companies/companies.module';
import { ApplicationsModule } from '../applications/applications.module';
import { JobBoardsModule } from '../job-boards/job-boards.module';
import { EventsModule } from '../events/events.module';
import { PrismaModule } from '../prisma/prisma.module';
import { McpTokensController } from './mcp-tokens.controller';
import { McpTokensService } from './mcp-tokens.service';
import { McpController } from './mcp.controller';

@Module({
  imports: [
    AuthModule,
    CompaniesModule,
    ApplicationsModule,
    JobBoardsModule,
    EventsModule,
    PrismaModule,
  ],
  controllers: [McpTokensController, McpController],
  providers: [McpTokensService],
  exports: [McpTokensService],
})
export class McpModule {}
