import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { getEnv } from "./env";

export type DbRole = "authenticated" | "service_role";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: getEnv().DATABASE_URL,
      max: 2,
      idleTimeoutMillis: 5000,
    });
  }
  return pool;
}

function encodeArg(value: unknown): unknown {
  if (value === undefined) return null;
  if (Array.isArray(value) && value.every((item) => typeof item === "string" || item == null)) {
    return value;
  }
  if (value !== null && typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    return JSON.stringify(value);
  }
  return value;
}

async function withClient<T>(
  role: DbRole,
  userId: string | null,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    if (role === "authenticated") {
      await client.query("set local role authenticated");
    }
    await client.query("select set_config('app.user_id', $1, true)", [userId ?? ""]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      // The connection may already be broken.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function asUser<T>(userId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  return withClient("authenticated", userId, fn);
}

export async function asService<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  return withClient("service_role", null, fn);
}

export async function queryAsUser<T extends QueryResultRow>(
  userId: string,
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  return asUser(userId, async (client) => {
    const result = await client.query<T>(text, values);
    return result.rows;
  });
}

export async function queryAsService<T extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  return asService(async (client) => {
    const result = await client.query<T>(text, values);
    return result.rows;
  });
}

export async function rpcAsUser<T>(
  userId: string,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  return asUser(userId, (client) => callRpc<T>(client, fn, args));
}

export async function rpcAsService<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  return asService((client) => callRpc<T>(client, fn, args));
}

async function callRpc<T>(
  client: PoolClient,
  fn: string,
  args: Record<string, unknown>,
): Promise<T> {
  if (!/^[a-z_][a-z0-9_]*$/.test(fn)) {
    throw new Error("Invalid function name");
  }
  const keys = Object.keys(args);
  const values = keys.map((key) => encodeArg(args[key]));
  const named = keys.map((key, index) => `${key} => $${index + 1}`).join(", ");
  const result = await client.query(`select * from public.${fn}(${named})`, values);
  if (result.rows.length === 0) return null as T;
  if (result.rows.length === 1) {
    const row = result.rows[0] as Record<string, unknown>;
    const columns = Object.keys(row);
    if (columns.length === 1 && (columns[0] === fn || columns[0] === "result")) {
      return row[columns[0]!] as T;
    }
    return row as T;
  }
  return result.rows as T;
}

export function pgError(error: unknown): { message?: string; details?: string; code?: string } {
  if (!error || typeof error !== "object") return {};
  const err = error as { message?: string; detail?: string; code?: string };
  return { message: err.message, details: err.detail, code: err.code };
}
