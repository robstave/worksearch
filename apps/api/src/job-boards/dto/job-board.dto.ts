import { IsString, IsOptional, IsBoolean, ValidateIf } from 'class-validator';

export class CreateJobBoardDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  link?: string;

  @IsOptional()
  @IsString()
  notesMd?: string;

  @ValidateIf((_board, value) => value !== undefined)
  @IsBoolean()
  starred?: boolean;
}

export class UpdateJobBoardDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  link?: string;

  @IsOptional()
  @IsString()
  notesMd?: string;

  @ValidateIf((_board, value) => value !== undefined)
  @IsBoolean()
  starred?: boolean;
}
