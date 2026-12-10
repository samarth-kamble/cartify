import { Controller, Get } from '@nestjs/common';
import type { DependencyState, HealthResponseDto } from '@workspace/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthResponseDto> {
    let postgres: DependencyState = 'down';
    try {
      await this.prisma.ping();
      postgres = 'up';
    } catch {
      postgres = 'down';
    }

    return {
      status: postgres === 'up' ? 'ok' : 'degraded',
      service: 'auth-service',
      dependencies: { postgres },
      timestamp: new Date().toISOString(),
    };
  }
}

