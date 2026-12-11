import { Controller, Get } from '@nestjs/common';
import type { DependencyState, HealthResponseDto } from '@workspace/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check(): Promise<HealthResponseDto> {
    const [postgres, redis]: [DependencyState, DependencyState] =
      await Promise.all([
        this.prisma
          .ping()
          .then((): DependencyState => 'up')
          .catch((): DependencyState => 'down'),
        this.redis
          .ping()
          .then((ok): DependencyState => (ok ? 'up' : 'down'))
          .catch((): DependencyState => 'down'),
      ]);

    return {
      status: postgres === 'up' && redis === 'up' ? 'ok' : 'degraded',
      service: 'auth-service',
      dependencies: { postgres, redis },
      timestamp: new Date().toISOString(),
    };
  }
}
