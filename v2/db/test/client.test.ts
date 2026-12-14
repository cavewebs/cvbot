import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "../src/client.ts";
import { resetDb } from "./setup.ts";

test("select 1 through db()", async () => {
  const rows = await db().execute(sql`select 1`);
  expect([...rows]).toEqual([{ "?column?": 1 }]);
});

test("resetDb truncates public tables", async () => {
  await db().execute(sql`create table reset_probe (id int)`);
  try {
    await db().execute(sql`insert into reset_probe values (1)`);
    await resetDb();
    expect([...(await db().execute(sql`select * from reset_probe`))]).toEqual([]);
  } finally {
    await db().execute(sql`drop table reset_probe`);
  }
});
