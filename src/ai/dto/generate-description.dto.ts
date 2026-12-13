import { IsString, MaxLength, MinLength } from 'class-validator';

export class GenerateDescriptionDto {
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  prompt!: string;
}
