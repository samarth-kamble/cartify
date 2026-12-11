import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  HttpException,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type JwtPayload, Role } from '@workspace/common';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CORRELATION_ID_HEADER,
  type CorrelatedRequest,
} from '../common/middleware/correlation-id.middleware';

type MaybeAuthedRequest = CorrelatedRequest & { user?: JwtPayload };

@Controller('catalog')
export class CatalogProxyController {
  private readonly catalogUrl: string;

  constructor(config: ConfigService) {
    this.catalogUrl = config.get<string>(
      'CATALOG_SERVICE_URL',
      'http://localhost:3003',
    );
  }

  @Post('categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  createCategory(
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/catalog/categories', req, res, body);
  }

  @Get('categories')
  listCategories(
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('GET', '/catalog/categories', req, res);
  }

  @Post('products')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.VENDOR)
  createProduct(
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/catalog/products', req, res, body);
  }

  @Get('products')
  listProducts(
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const queryIdx = req.originalUrl.indexOf('?');
    const qs = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    return this.forward('GET', `/catalog/products${qs}`, req, res);
  }

  @Get('products/:id')
  getProduct(
    @Param('id') id: string,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('GET', `/catalog/products/${id}`, req, res);
  }

  @Post('uploads/presign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.VENDOR)
  presignUpload(
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/catalog/uploads/presign', req, res, body);
  }

  @Patch('products/:id/media')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.VENDOR)
  attachMedia(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('PATCH', `/catalog/products/${id}/media`, req, res, body);
  }

  private async forward(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    req: MaybeAuthedRequest,
    res: Response,
    body?: unknown,
  ): Promise<unknown> {
    let upstream: globalThis.Response;
    try {
      upstream = await fetch(`${this.catalogUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          [CORRELATION_ID_HEADER]: req.correlationId ?? '',
          ...(req.user ? { 'x-user-id': req.user.sub, 'x-user-role': req.user.role } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new BadGatewayException('catalog-service is unavailable');
    }

    const data = (await upstream.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!upstream.ok) {
      const msg = Array.isArray(data.message)
        ? data.message.join('; ')
        : typeof data.message === 'string'
          ? data.message
          : 'Upstream catalog error';
      throw new HttpException(msg, upstream.status);
    }

    res.status(upstream.status);
    return data;
  }
}
