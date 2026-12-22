import { JobProfileController } from './job-profile.controller';
import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  controllers: [JobProfileController, AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
