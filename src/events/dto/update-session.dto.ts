import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateSessionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  speaker?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  startTime?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  endTime?: string;
}
