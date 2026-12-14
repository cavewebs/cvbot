import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import { db, closeDb } from "../src/client.ts";

// Tests always use the test database, never DATABASE_URL.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  `postgres://postgres:postgres@localhost:${process.env.CVBOT_PG_PORT ?? 5433}/cvbot_test`;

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
