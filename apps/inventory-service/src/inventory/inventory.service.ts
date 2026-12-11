import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReserveStockDto } from './dto/reserve-stock.dto';
import { SetStockDto } from './dto/set-stock.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async setStock(vendorId: string, dto: SetStockDto) {
    const existing = await this.prisma.db.orm.public.InventoryItem.where({
      productId: dto.productId,
    }).first();

    if (existing) {
      return this.prisma.db.orm.public.InventoryItem.where({
        productId: dto.productId,
      }).update({
        availableQty: dto.availableQty,
        reservedQty: 0,
      });
    }

    return this.prisma.db.orm.public.InventoryItem.create({
      productId: dto.productId,
      vendorId,
      availableQty: dto.availableQty,
      reservedQty: 0,
    });
  }

  async getStock(productId: string) {
    const item = await this.prisma.db.orm.public.InventoryItem.where({
      productId,
    }).first();
    if (!item) {
      throw new NotFoundException('Inventory item not found');
    }
    return item;
  }

  /**
   * DELIBERATE BUG FOR DAY 8 DEMO:
   * Classic non-atomic read-modify-write race condition.
   * Concurrent requests read the same availableQty before any write commits,
   * allowing far more reservations than actual stock (overselling).
   * Fixed in Day 9 using DB locking, TTL reservations, and Redis Lua.
   */
  async reserveNaive(dto: ReserveStockDto) {
    const item = await this.getStock(dto.productId);
    const available = Number(item.availableQty);
    const reserved = Number(item.reservedQty);

    if (available < dto.quantity) {
      throw new ConflictException('Insufficient stock');
    }

    // Simulate realistic network/service latency between read and write
    await new Promise((resolve) => setTimeout(resolve, 25));

    const updated = await this.prisma.db.orm.public.InventoryItem.where({
      productId: dto.productId,
    }).update({
      availableQty: available - dto.quantity,
      reservedQty: reserved + dto.quantity,
    });

    return {
      mode: 'naive',
      reserved: dto.quantity,
      remainingAvailable: updated?.availableQty ?? available - dto.quantity,
    };
  }
}
