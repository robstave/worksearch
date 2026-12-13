import { IsString, Matches, MaxLength } from 'class-validator';

export class ResumeDraft {
  @IsString() @Matches(/\S/) @MaxLength(100) key!: string;
  @IsString() @Matches(/\S/) text!: string;
}
export class ReviewedResume extends ResumeDraft {
  @IsString() revision!: string;
}
