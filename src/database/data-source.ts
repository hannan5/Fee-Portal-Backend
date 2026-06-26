import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';

// The TypeORM CLI runs outside the Nest application context, so it does not get
// configuration from `@nestjs/config`. Load the same `.env` the app uses here so
// migrations target the exact database described by the environment.
loadEnv();

/**
 * DataSource used exclusively by the TypeORM CLI (migration generate/run/revert).
 * It mirrors `database.config.ts` but resolves entities/migrations from the
 * TypeScript sources so the CLI can run via ts-node.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  synchronize: false,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
});
