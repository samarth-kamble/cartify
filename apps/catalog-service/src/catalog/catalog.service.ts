import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { AttachMediaDto } from './dto/attach-media.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { PresignUploadDto } from './dto/presign-upload.dto';

@Injectable()
export class CatalogService {
  private readonly userVendorUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    config: ConfigService,
  ) {
    this.userVendorUrl = config.get<string>(
      'USER_VENDOR_SERVICE_URL',
      'http://localhost:3002',
    );
  }

  async createCategory(dto: CreateCategoryDto) {
    const existing = await this.prisma.db.orm.public.Category.where({
      slug: dto.slug,
    }).first();
    if (existing) {
      throw new ConflictException('Category slug already exists');
    }

    return this.prisma.db.orm.public.Category.create({
      name: dto.name.trim(),
      slug: dto.slug,
    });
  }

  async listCategories() {
    return this.prisma.db.orm.public.Category.orderBy((c) =>
      c.name.asc(),
    ).all();
  }

  async createProduct(userId: string, dto: CreateProductDto) {
    const vendor = await this.verifyApprovedVendor(userId);

    const category = await this.prisma.db.orm.public.Category.where({
      id: dto.categoryId,
    }).first();
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    const existingSlug = await this.prisma.db.orm.public.Product.where({
      slug: dto.slug,
    }).first();
    if (existingSlug) {
      throw new ConflictException('Product slug already exists');
    }

    return this.prisma.db.orm.public.Product.create({
      vendorId: vendor.id,
      categoryId: dto.categoryId,
      title: dto.title.trim(),
      slug: dto.slug,
      description: dto.description?.trim() ?? null,
      type: dto.type,
      priceCents: dto.priceCents,
      currency: (dto.currency ?? 'USD').toUpperCase(),
      sku: dto.sku?.trim() ?? null,
      weightGrams: dto.weightGrams ?? null,
      maxDownloads: dto.maxDownloads ?? null,
    });
  }

  async listProducts(query: ListProductsQueryDto) {
    const limit = query.limit ?? 20;

    let collection = this.prisma.db.orm.public.Product.where({
      isActive: true,
      ...(query.type ? { type: query.type } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    });

    if (query.cursor) {
      const cursor = query.cursor;
      collection = collection.where((p) => p.id.gt(cursor));
    }

    const rows = await collection
      .orderBy((p) => p.id.asc())
      .limit(limit + 1)
      .all();

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? String(items[items.length - 1].id) : null;

    return {
      items,
      nextCursor,
    };
  }

  async getProductById(id: string) {
    const product = await this.prisma.db.orm.public.Product.where({
      id,
    }).first();
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async presignUpload(userId: string, dto: PresignUploadDto) {
    const vendor = await this.verifyApprovedVendor(userId);
    return this.storage.createPresignedUploadUrl(
      vendor.id,
      dto.kind,
      dto.fileName,
      dto.contentType,
    );
  }

  async attachMedia(userId: string, productId: string, dto: AttachMediaDto) {
    const vendor = await this.verifyApprovedVendor(userId);
    const product = await this.getProductById(productId);

    if (String(product.vendorId) !== vendor.id) {
      throw new ForbiddenException('You do not own this product');
    }

    return this.prisma.db.orm.public.Product.where({ id: productId }).update({
      ...(dto.imageKey !== undefined ? { imageKey: dto.imageKey } : {}),
      ...(dto.digitalAssetKey !== undefined
        ? { digitalAssetKey: dto.digitalAssetKey }
        : {}),
    });
  }

  private async verifyApprovedVendor(
    userId: string,
  ): Promise<{ id: string; status: string }> {
    let res: globalThis.Response;
    try {
      res = await fetch(`${this.userVendorUrl}/vendors/me`, {
        headers: { 'x-user-id': userId },
      });
    } catch {
      throw new ForbiddenException('Unable to verify vendor status');
    }

    if (!res.ok) {
      throw new ForbiddenException('Vendor profile not found');
    }

    const vendor = (await res.json()) as { id: string; status: string };
    if (vendor.status !== 'APPROVED') {
      throw new ForbiddenException(
        `Vendor must be APPROVED to list products (current: ${vendor.status})`,
      );
    }

    return vendor;
  }
}
