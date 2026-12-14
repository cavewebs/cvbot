import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { TEST_DB } from "./env.ts";

/** Migrates the test database and empties it (the same database the unit tests use: don't run both at once). */
export default async function globalSetup() {
  process.env.DATABASE_URL = TEST_DB;
  const { closeDb, db } = await import("@cvbot/db");
  try {
    await migrate(db(), { migrationsFolder: `${import.meta.dirname}/../../db/drizzle` });
    await db().execute(sql`DO $$ DECLARE t text; BEGIN
      SELECT string_agg(format('%I', tablename), ', ') INTO t FROM pg_tables WHERE schemaname = 'public';
      IF t IS NOT NULL THEN EXECUTE 'TRUNCATE ' || t || ' RESTART IDENTITY CASCADE'; END IF; END $$;`);
  } finally {
    await closeDb();
  }
}
