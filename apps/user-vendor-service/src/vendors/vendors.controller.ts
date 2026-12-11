import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApplyVendorDto } from './dto/apply-vendor.dto';
import { RejectVendorDto } from './dto/reject-vendor.dto';
import { VendorsService } from './vendors.service';

@Controller()
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Post('vendors/apply')
  apply(
    @Headers('x-user-id') userId: string | undefined,
    @Body() dto: ApplyVendorDto,
  ) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.vendorsService.apply(userId, dto);
  }

  @Get('vendors/me')
  getMine(@Headers('x-user-id') userId: string | undefined) {
    if (!userId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.vendorsService.getMine(userId);
  }

  @Get('admin/vendors/pending')
  listPending() {
    return this.vendorsService.listPending();
  }

  @Patch('admin/vendors/:id/approve')
  approve(
    @Param('id') vendorId: string,
    @Headers('x-user-id') adminUserId: string | undefined,
  ) {
    if (!adminUserId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.vendorsService.approve(vendorId, adminUserId);
  }

  @Patch('admin/vendors/:id/reject')
  reject(
    @Param('id') vendorId: string,
    @Headers('x-user-id') adminUserId: string | undefined,
    @Body() dto: RejectVendorDto,
  ) {
    if (!adminUserId) {
      throw new BadRequestException('Missing x-user-id header');
    }
    return this.vendorsService.reject(vendorId, adminUserId, dto.reason);
  }
}
