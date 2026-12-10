import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb } from '@workspace/db';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: ReturnType<typeof createDb>;

  constructor(config: ConfigService) {
    this.db = createDb(
      config.get<string>('AUTH_DATABASE_URL') ??
        config.getOrThrow<string>('DATABASE_URL'),
    );
  }

  async ping(): Promise<boolean> {
    await this.db.orm.public.User.first();
    return true;
  }

  async onModuleDestroy(): Promise<void> {
    if ('close' in this.db && typeof this.db.close === 'function') {
      await (this.db as { close: () => Promise<void> }).close();
    }
  }
}
