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

type AuthedRequest = CorrelatedRequest & { user: JwtPayload };

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class VendorProxyController {
  private readonly userVendorUrl: string;

  constructor(config: ConfigService) {
    this.userVendorUrl = config.get<string>(
      'USER_VENDOR_SERVICE_URL',
      'http://localhost:3002',
    );
  }

  @Post('vendors/apply')
  @Roles(Role.VENDOR)
  apply(
    @Body() body: unknown,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('POST', '/vendors/apply', req, res, body);
  }

  @Get('vendors/me')
  @Roles(Role.VENDOR)
  getMine(
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('GET', '/vendors/me', req, res);
  }

  @Get('admin/vendors/pending')
  @Roles(Role.ADMIN)
  listPending(
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('GET', '/admin/vendors/pending', req, res);
  }

  @Patch('admin/vendors/:id/approve')
  @Roles(Role.ADMIN)
  approve(
    @Param('id') id: string,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('PATCH', `/admin/vendors/${id}/approve`, req, res);
  }

  @Patch('admin/vendors/:id/reject')
  @Roles(Role.ADMIN)
  reject(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('PATCH', `/admin/vendors/${id}/reject`, req, res, body);
  }

  private async forward(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    req: AuthedRequest,
    res: Response,
    body?: unknown,
  ): Promise<unknown> {
    let upstream: globalThis.Response;
    try {
      upstream = await fetch(`${this.userVendorUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': req.user.sub,
          'x-user-role': req.user.role,
          [CORRELATION_ID_HEADER]: req.correlationId ?? '',
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new BadGatewayException('user-vendor-service is unavailable');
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
          : 'Upstream user-vendor error';
      throw new HttpException(msg, upstream.status);
    }

    res.status(upstream.status);
    return data;
  }
}
