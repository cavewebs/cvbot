export const PORT = 3913;
export const BASE = `http://localhost:${PORT}`;
export const TEST_DB =
  process.env.TEST_DATABASE_URL ?? `postgres://postgres:postgres@localhost:${process.env.CVBOT_PG_PORT ?? 5433}/cvbot_test`;
