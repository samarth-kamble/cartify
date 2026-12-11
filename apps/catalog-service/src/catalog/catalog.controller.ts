import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { AttachMediaDto } from './dto/attach-media.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { PresignUploadDto } from './dto/presign-upload.dto';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.catalogService.createCategory(dto);
  }

  @Get('categories')
  listCategories() {
    return this.catalogService.listCategories();
  }

  @Post('products')
  createProduct(
    @Headers('x-user-id') userId: string | undefined,
    @Body() dto: CreateProductDto,
  ) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.catalogService.createProduct(userId, dto);
  }

  @Get('products')
  listProducts(@Query() query: ListProductsQueryDto) {
    return this.catalogService.listProducts(query);
  }

  @Get('products/:id')
  getProductById(@Param('id') id: string) {
    return this.catalogService.getProductById(id);
  }

  @Post('uploads/presign')
  presignUpload(
    @Headers('x-user-id') userId: string | undefined,
    @Body() dto: PresignUploadDto,
  ) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.catalogService.presignUpload(userId, dto);
  }

  @Patch('products/:id/media')
  attachMedia(
    @Headers('x-user-id') userId: string | undefined,
    @Param('id') id: string,
    @Body() dto: AttachMediaDto,
  ) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.catalogService.attachMedia(userId, id, dto);
  }
}
