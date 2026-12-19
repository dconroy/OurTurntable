import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local" });
config();

const url =
  process.env.DATABASE_URL ?? "postgres://ourturntable:ourturntable@127.0.0.1:54329/ourturntable";

async function main() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const dir = path.resolve("db/tests");
  const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
  let failed = 0;
  for (const file of files) {
    const sql = readFileSync(path.join(dir, file), "utf8");
    try {
      await client.query(sql);
      console.log(`${file} ok`);
    } catch (error) {
      failed += 1;
      console.error(`${file} failed`, error instanceof Error ? error.message : error);
    }
  }
  await client.end();
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
