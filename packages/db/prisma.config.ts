import { config } from 'dotenv';
import {
  defineConfig as ormConfig,
  postgres17,
  postgresDriver,
} from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

config({ path: '../../.env' });
config();

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      path: './src/prisma/contract.prisma',
      requiredCapabilities: [...postgres17, ...postgresDriver],
    },
    db: {
      connection: (process.env['DATABASE_URL'] ??
        process.env['AUTH_DATABASE_URL'])!,
    },
  }),
});
