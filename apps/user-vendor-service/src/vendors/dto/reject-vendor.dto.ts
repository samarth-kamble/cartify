import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectVendorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}
