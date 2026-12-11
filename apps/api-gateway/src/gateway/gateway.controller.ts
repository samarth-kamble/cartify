import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { type JwtPayload, Role } from '@workspace/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CorrelatedRequest } from '../common/middleware/correlation-id.middleware';

@Controller('gateway')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GatewayController {
  @Get('me')
  getMe(@Req() req: CorrelatedRequest & { user: JwtPayload }) {
    return {
      user: req.user,
      correlationId: req.correlationId,
    };
  }

  @Get('vendor-only')
  @Roles(Role.VENDOR)
  vendorOnly(@Req() req: CorrelatedRequest & { user: JwtPayload }) {
    return {
      message: 'Vendor portal access granted',
      userId: req.user.sub,
      correlationId: req.correlationId,
    };
  }

  @Get('admin-only')
  @Roles(Role.ADMIN)
  adminOnly(@Req() req: CorrelatedRequest & { user: JwtPayload }) {
    return {
      message: 'Admin portal access granted',
      userId: req.user.sub,
      correlationId: req.correlationId,
    };
  }
}
