import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApplyVendorDto } from './dto/apply-vendor.dto';

@Injectable()
export class VendorsService {
  constructor(private readonly prisma: PrismaService) {}

  async apply(userId: string, dto: ApplyVendorDto) {
    const existingByUser =
      await this.prisma.db.orm.public.VendorProfile.where({
        userId,
      }).first();
    if (existingByUser) {
      throw new ConflictException('Vendor application already exists for user');
    }

    const existingBySlug =
      await this.prisma.db.orm.public.VendorProfile.where({
        slug: dto.slug,
      }).first();
    if (existingBySlug) {
      throw new ConflictException('Store slug is already taken');
    }

    return this.prisma.db.orm.public.VendorProfile.create({
      userId,
      storeName: dto.storeName.trim(),
      slug: dto.slug,
      description: dto.description?.trim() ?? null,
      status: 'PENDING',
    });
  }

  async getMine(userId: string) {
    const profile = await this.prisma.db.orm.public.VendorProfile.where({
      userId,
    }).first();
    if (!profile) {
      throw new NotFoundException('Vendor profile not found');
    }
    return profile;
  }

  async listPending() {
    return this.prisma.db.orm.public.VendorProfile.where({
      status: 'PENDING',
    }).all();
  }

  async approve(vendorId: string, adminUserId: string) {
    const vendor = await this.findVendorOrThrow(vendorId);
    if (String(vendor.status) !== 'PENDING') {
      throw new ConflictException(
        `Cannot approve vendor in status ${String(vendor.status)}`,
      );
    }

    return this.prisma.db.orm.public.VendorProfile.where({
      id: vendorId,
    }).update({
      status: 'APPROVED',
      reviewedBy: adminUserId,
      reviewedAt: new Date(),
      rejectionReason: null,
    });
  }

  async reject(vendorId: string, adminUserId: string, reason: string) {
    const vendor = await this.findVendorOrThrow(vendorId);
    if (String(vendor.status) !== 'PENDING') {
      throw new ConflictException(
        `Cannot reject vendor in status ${String(vendor.status)}`,
      );
    }

    return this.prisma.db.orm.public.VendorProfile.where({
      id: vendorId,
    }).update({
      status: 'REJECTED',
      rejectionReason: reason.trim(),
      reviewedBy: adminUserId,
      reviewedAt: new Date(),
    });
  }

  private async findVendorOrThrow(vendorId: string) {
    const vendor = await this.prisma.db.orm.public.VendorProfile.where({
      id: vendorId,
    }).first();
    if (!vendor) {
      throw new NotFoundException('Vendor profile not found');
    }
    return vendor;
  }
}
