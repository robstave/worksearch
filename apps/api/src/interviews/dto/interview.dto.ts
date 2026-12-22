import { IsArray, IsString, Matches, ValidateIf } from 'class-validator';

function OptionalField() {
  return ValidateIf((_, value) => value !== undefined);
}

class InterviewFields {
  @OptionalField()
  @IsString()
  storyMd?: string;

  @OptionalField()
  @IsString()
  notesMd?: string;

  @OptionalField()
  @IsArray()
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  tags?: string[];
}

export class CreateInterviewDto extends InterviewFields {
  @IsString()
  @Matches(/\S/)
  title!: string;
}

export class UpdateInterviewDto extends InterviewFields {
  @OptionalField()
  @IsString()
  @Matches(/\S/)
  title?: string;
}
