import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  HttpException,
  Param,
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

@Controller('inventory')
export class InventoryProxyController {
  private readonly inventoryUrl: string;

  constructor(config: ConfigService) {
    this.inventoryUrl = config.get<string>(
      'INVENTORY_SERVICE_URL',
      'http://localhost:3004',
    );
  }

  @Post('stock')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.VENDOR)
  setStock(
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/inventory/stock', req, res, body);
  }

  @Get(':productId')
  getStock(
    @Param('productId') productId: string,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('GET', `/inventory/${productId}`, req, res);
  }

  @Post('reserve-naive')
  @UseGuards(JwtAuthGuard)
  reserveNaive(
    @Body() body: unknown,
    @Req() req: MaybeAuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/inventory/reserve-naive', req, res, body);
  }

  private async forward(
    method: 'GET' | 'POST',
    path: string,
    req: MaybeAuthedRequest,
    res: Response,
    body?: unknown,
  ): Promise<unknown> {
    let upstream: globalThis.Response;
    try {
      upstream = await fetch(`${this.inventoryUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          [CORRELATION_ID_HEADER]: req.correlationId ?? '',
          ...(req.user
            ? { 'x-user-id': req.user.sub, 'x-user-role': req.user.role }
            : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new BadGatewayException('inventory-service is unavailable');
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
          : 'Upstream inventory error';
      throw new HttpException(msg, upstream.status);
    }

    res.status(upstream.status);
    return data;
  }
}
