import {
  BadGatewayException,
  Body,
  Controller,
  HttpException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import {
  CORRELATION_ID_HEADER,
  type CorrelatedRequest,
} from '../common/middleware/correlation-id.middleware';

@Controller('auth')
export class AuthProxyController {
  private readonly authServiceUrl: string;

  constructor(config: ConfigService) {
    this.authServiceUrl = config.get<string>(
      'AUTH_SERVICE_URL',
      'http://localhost:3001',
    );
  }

  @Post('register')
  register(
    @Body() body: unknown,
    @Req() req: CorrelatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('/auth/register', body, req, res);
  }

  @Post('login')
  login(
    @Body() body: unknown,
    @Req() req: CorrelatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('/auth/login', body, req, res);
  }

  @Post('refresh')
  refresh(
    @Body() body: unknown,
    @Req() req: CorrelatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('/auth/refresh', body, req, res);
  }

  @Post('logout')
  logout(
    @Body() body: unknown,
    @Req() req: CorrelatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.forward('/auth/logout', body, req, res);
  }

  private async forward(
    path: string,
    body: unknown,
    req: CorrelatedRequest,
    res: Response,
  ): Promise<unknown> {
    let upstream: globalThis.Response;
    try {
      upstream = await fetch(`${this.authServiceUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CORRELATION_ID_HEADER]: req.correlationId ?? '',
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new BadGatewayException('auth-service is unavailable');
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
          : 'Upstream auth error';
      throw new HttpException(msg, upstream.status);
    }

    res.status(upstream.status);
    return data;
  }
}
