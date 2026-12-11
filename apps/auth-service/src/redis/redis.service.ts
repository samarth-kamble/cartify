import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export interface StoredRefreshToken {
  userId: string;
  familyId: string;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis({
      host: config.get<string>('REDIS_HOST', 'localhost'),
      port: Number(config.get<string>('REDIS_PORT', '6379')),
      maxRetriesPerRequest: 2,
    });
  }

  async ping(): Promise<boolean> {
    const res = await this.client.ping();
    return res === 'PONG';
  }

  async storeRefreshToken(
    userId: string,
    familyId: string,
    jti: string,
    ttlSeconds: number,
  ): Promise<void> {
    const multi = this.client.multi();
    multi.set(
      this.tokenKey(jti),
      JSON.stringify({ userId, familyId } satisfies StoredRefreshToken),
      'EX',
      ttlSeconds,
    );
    multi.set(this.familyKey(familyId), jti, 'EX', ttlSeconds);
    multi.sadd(this.userFamiliesKey(userId), familyId);
    multi.expire(this.userFamiliesKey(userId), ttlSeconds);
    await multi.exec();
  }

  async getRefreshToken(jti: string): Promise<StoredRefreshToken | null> {
    const raw = await this.client.get(this.tokenKey(jti));
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as StoredRefreshToken;
  }

  async rotateRefreshToken(
    oldJti: string,
    userId: string,
    familyId: string,
    newJti: string,
    ttlSeconds: number,
  ): Promise<void> {
    const multi = this.client.multi();
    multi.del(this.tokenKey(oldJti));
    multi.set(
      this.tokenKey(newJti),
      JSON.stringify({ userId, familyId } satisfies StoredRefreshToken),
      'EX',
      ttlSeconds,
    );
    multi.set(this.familyKey(familyId), newJti, 'EX', ttlSeconds);
    multi.sadd(this.userFamiliesKey(userId), familyId);
    multi.expire(this.userFamiliesKey(userId), ttlSeconds);
    await multi.exec();
  }

  async revokeFamily(userId: string, familyId: string): Promise<boolean> {
    const activeJti = await this.client.get(this.familyKey(familyId));
    const multi = this.client.multi();
    if (activeJti) {
      multi.del(this.tokenKey(activeJti));
    }
    multi.del(this.familyKey(familyId));
    multi.srem(this.userFamiliesKey(userId), familyId);
    await multi.exec();
    return Boolean(activeJti);
  }

  async revokeAllUserFamilies(userId: string): Promise<void> {
    const familyIds = await this.client.smembers(this.userFamiliesKey(userId));
    if (familyIds.length === 0) {
      return;
    }

    const activeJtis = await Promise.all(
      familyIds.map((fid) => this.client.get(this.familyKey(fid))),
    );

    const multi = this.client.multi();
    for (let i = 0; i < familyIds.length; i++) {
      multi.del(this.familyKey(familyIds[i]));
      const jti = activeJtis[i];
      if (jti) {
        multi.del(this.tokenKey(jti));
      }
    }
    multi.del(this.userFamiliesKey(userId));
    await multi.exec();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }

  private tokenKey(jti: string): string {
    return `rt:${jti}`;
  }

  private familyKey(familyId: string): string {
    return `rt_family:${familyId}`;
  }

  private userFamiliesKey(userId: string): string {
    return `user_families:${userId}`;
  }
}
