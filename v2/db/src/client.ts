import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

let sqlClient: ReturnType<typeof postgres> | undefined;
let instance: PostgresJsDatabase<typeof schema> | undefined;

export function db(): PostgresJsDatabase<typeof schema> {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    sqlClient = postgres(url);
    instance = drizzle(sqlClient, { schema });
  }
  return instance;
}

export async function closeDb(): Promise<void> {
  await sqlClient?.end();
  sqlClient = instance = undefined;
}
export * from "./schema.ts";
export * from "./queue.ts";
