import { MatchService } from './match.service';
import { GeminiProvider, MatchProvider } from './match.provider';
import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  controllers: [ApplicationsController],
  providers: [
    ApplicationsService,
    MatchService,
    { provide: MatchProvider, useClass: GeminiProvider },
  ],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
