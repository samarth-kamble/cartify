import { IsInt, IsUUID, Min } from 'class-validator';

export class SetStockDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(0)
  availableQty!: number;
}
