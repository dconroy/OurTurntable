import { config } from "dotenv";

config({ path: ".env.local" });
config();

const url = process.env.DATABASE_URL ?? "postgres://ourturntable:ourturntable@127.0.0.1:54329/ourturntable";

function isLocal(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}

if (!isLocal(url)) {
  console.error(`Refusing to run a destructive database command against a non-local host: ${url}`);
  process.exit(1);
}

console.log(`Target: local Postgres (${new URL(url).host})`);
