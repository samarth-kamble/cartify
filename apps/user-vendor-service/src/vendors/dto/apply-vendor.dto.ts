import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ApplyVendorDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  storeName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase alphanumeric with hyphens',
  })
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
