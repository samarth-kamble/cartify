import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AttachMediaDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  imageKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  digitalAssetKey?: string;
}
