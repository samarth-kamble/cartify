import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export enum UploadKindDto {
  IMAGE = 'IMAGE',
  DIGITAL_ASSET = 'DIGITAL_ASSET',
}

export class PresignUploadDto {
  @IsEnum(UploadKindDto)
  kind!: UploadKindDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  contentType!: string;
}
