import postgres, { type PostgresClient } from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract: Contract = contractFromJson<Contract>(contractJson);
export type { Contract };
export type DbClient = PostgresClient<Contract>;

export function createDb(url?: string): DbClient {
  const connectionString =
    url ?? process.env['DATABASE_URL'] ?? process.env['AUTH_DATABASE_URL'];
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to create DB client');
  }
  return postgres({
    contract,
    url: connectionString,
  });
}
