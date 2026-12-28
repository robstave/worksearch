import {
  MaxLength,
  ValidateIf,
  IsString,
  IsOptional,
  IsEnum,
  MinLength,
  IsArray,
  IsDateString,
  IsBoolean,
} from 'class-validator';

export enum AppState {
  INTERESTED = 'INTERESTED',
  APPLIED = 'APPLIED',
  SCREENING = 'SCREENING',
  INTERVIEW = 'INTERVIEW',
  INTERVIEW_2 = 'INTERVIEW_2',
  INTERVIEW_3 = 'INTERVIEW_3',
  OFFER = 'OFFER',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  REJECTED = 'REJECTED',
  GHOSTED = 'GHOSTED',
  TRASH = 'TRASH',
}

export enum WorkLocationType {
  REMOTE = 'REMOTE',
  ONSITE = 'ONSITE',
  HYBRID = 'HYBRID',
  CONTRACT = 'CONTRACT',
}

export class CreateApplicationDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  resumeId?: string | null;

  @IsString()
  companyId!: string;

  @IsString()
  @MinLength(1)
  jobTitle!: string;

  @IsOptional()
  @IsString()
  jobReqUrl?: string;

  @IsOptional()
  @IsString()
  salaryRange?: string;

  @IsOptional()
  @IsString()
  salaryRequirements?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20000)
  otherNotesMd?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  jobDescriptionMd?: string;

  @IsOptional()
  @IsEnum(WorkLocationType)
  workLocation?: WorkLocationType;

  @IsOptional()
  @IsBoolean()
  easyApply?: boolean;

  @IsOptional()
  @IsBoolean()
  shady?: boolean;

  @IsOptional()
  @IsBoolean()
  longShot?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  securityClearance?: boolean;

  @IsOptional()
  @IsBoolean()
  hot?: boolean;

  @IsOptional()
  @IsBoolean()
  coverLetter?: boolean;

  @IsOptional()
  @IsEnum(AppState)
  initialState?: AppState;

  @IsOptional()
  @IsDateString()
  appliedAt?: string;
}

export class UpdateApplicationDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  resumeId?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(1)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  jobReqUrl?: string | null;

  @IsOptional()
  @IsString()
  salaryRange?: string | null;

  @IsOptional()
  @IsString()
  salaryRequirements?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20000)
  otherNotesMd?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  jobDescriptionMd?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsEnum(WorkLocationType)
  workLocation?: WorkLocationType;

  @IsOptional()
  @IsBoolean()
  easyApply?: boolean;

  @IsOptional()
  @IsBoolean()
  shady?: boolean;

  @IsOptional()
  @IsBoolean()
  longShot?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  securityClearance?: boolean;

  @IsOptional()
  @IsBoolean()
  coverLetter?: boolean;

  @IsOptional()
  @IsBoolean()
  hot?: boolean;

  @IsOptional()
  @IsDateString()
  appliedAt?: string;
}

export class MoveApplicationDto {
  @IsEnum(AppState)
  toState!: AppState;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsDateString()
  transitionedAt?: string;
}

export class UpdateTransitionDto {
  @IsOptional()
  @IsDateString()
  transitionedAt?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
