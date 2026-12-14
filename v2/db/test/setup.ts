import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { db, closeDb } from "../src/client.ts";

// Tests always use the test database, never DATABASE_URL.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  `postgres://postgres:postgres@localhost:${process.env.CVBOT_PG_PORT ?? 5433}/cvbot_test`;

// Idempotent; the advisory lock stops test files starting together from racing on a fresh database.
const migrator = postgres(process.env.DATABASE_URL, { max: 1 });
await migrator`select pg_advisory_lock(7357)`;
try {
  await migrate(drizzle(migrator), { migrationsFolder: `${import.meta.dirname}/../drizzle` });
} finally {
  await migrator`select pg_advisory_unlock(7357)`;
  await migrator.end();
}

/** Truncate every table in public except drizzle's migration bookkeeping. */
export async function resetDb(): Promise<void> {
  await db().execute(sql`
    DO $$ DECLARE t text;
    BEGIN
      SELECT string_agg(format('%I', tablename), ', ') INTO t
        FROM pg_tables WHERE schemaname = 'public';
      IF t IS NOT NULL THEN EXECUTE 'TRUNCATE ' || t || ' RESTART IDENTITY CASCADE'; END IF;
    END $$;`);
}

beforeEach(resetDb);
afterAll(closeDb);
