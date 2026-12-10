import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DependencyState, HealthResponseDto } from '@workspace/common';
import Redis from 'ioredis';
import { Kafka, logLevel } from 'kafkajs';

@Controller('health')
export class HealthController {
  constructor(private readonly config: ConfigService) {}

  @Get()
  async check(): Promise<HealthResponseDto> {
    const [redis, kafka] = await Promise.all([
      this.checkRedis(),
      this.checkKafka(),
    ]);

    const allUp = redis === 'up' && kafka === 'up';

    return {
      status: allUp ? 'ok' : 'degraded',
      service: 'api-gateway',
      dependencies: { redis, kafka },
      timestamp: new Date().toISOString(),
    };
  }

  private async checkRedis(): Promise<DependencyState> {
    const host = this.config.get<string>('REDIS_HOST', 'localhost');
    const port = Number(this.config.get<string>('REDIS_PORT', '6379'));
    const client = new Redis({
      host,
      port,
      lazyConnect: true,
      connectTimeout: 2000,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });

    try {
      await client.connect();
      const pong = await client.ping();
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    } finally {
      client.disconnect();
    }
  }

  private async checkKafka(): Promise<DependencyState> {
    const brokersRaw = this.config.get<string>('KAFKA_BROKERS', '');
    if (!brokersRaw) {
      return 'down';
    }

    const brokers = brokersRaw
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    const kafka = new Kafka({
      clientId: 'api-gateway-health',
      brokers,
      connectionTimeout: 2000,
      requestTimeout: 2000,
      retry: { retries: 0 },
      logLevel: logLevel.NOTHING,
    });

    const admin = kafka.admin();
    try {
      await admin.connect();
      await admin.listTopics();
      return 'up';
    } catch {
      return 'down';
    } finally {
      await admin.disconnect().catch(() => undefined);
    }
  }
}
