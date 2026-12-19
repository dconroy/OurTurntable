import { config } from "dotenv";
import pg from "pg";
import { spawnSync } from "node:child_process";

config({ path: ".env.local" });
config();

const url =
  process.env.DATABASE_URL ?? "postgres://ourturntable:ourturntable@127.0.0.1:54329/ourturntable";

async function main() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("drop schema if exists public cascade");
  await client.query("drop schema if exists private cascade");
  await client.query("drop schema if exists extensions cascade");
  await client.query("create schema public");
  await client.query("grant all on schema public to public");
  await client.end();
  const result = spawnSync("pnpm", ["exec", "tsx", "scripts/db-migrate.ts"], { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
