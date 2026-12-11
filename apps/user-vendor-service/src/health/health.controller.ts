import { Controller, Get } from '@nestjs/common';
import type { DependencyState, HealthResponseDto } from '@workspace/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthResponseDto> {
    const postgres: DependencyState = await this.prisma
      .ping()
      .then((): DependencyState => 'up')
      .catch((): DependencyState => 'down');

    return {
      status: postgres === 'up' ? 'ok' : 'degraded',
      service: 'user-vendor-service',
      dependencies: { postgres },
      timestamp: new Date().toISOString(),
    };
  }
}
