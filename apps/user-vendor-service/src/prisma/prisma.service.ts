import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb, type DbClient } from '@workspace/db';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: DbClient;

  constructor(config: ConfigService) {
    this.db = createDb(
      config.get<string>('USER_VENDOR_DATABASE_URL') ??
        config.getOrThrow<string>('DATABASE_URL'),
    );
  }

  async ping(): Promise<boolean> {
    await this.db.orm.public.VendorProfile.first();
    return true;
  }

  async onModuleDestroy(): Promise<void> {
    if ('close' in this.db && typeof this.db.close === 'function') {
      await (this.db as { close: () => Promise<void> }).close();
    }
  }
}
