import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ReserveStockDto } from './dto/reserve-stock.dto';
import { SetStockDto } from './dto/set-stock.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('stock')
  setStock(
    @Headers('x-user-id') userId: string | undefined,
    @Body() dto: SetStockDto,
  ) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.inventoryService.setStock(userId, dto);
  }

  @Get(':productId')
  getStock(@Param('productId') productId: string) {
    return this.inventoryService.getStock(productId);
  }

  @Post('reserve-naive')
  @HttpCode(HttpStatus.OK)
  reserveNaive(@Body() dto: ReserveStockDto) {
    return this.inventoryService.reserveNaive(dto);
  }
}
