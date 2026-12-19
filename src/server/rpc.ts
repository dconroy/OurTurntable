import { AppError } from "@/core/errors";
import { pgError, rpcAsService, rpcAsUser } from "./db";
import type { AuthContext } from "./auth";

export async function rpc<T>(
  auth: AuthContext,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await rpcAsUser<T>(auth.userId, fn, args ?? {});
  } catch (error) {
    throw Object.assign(new Error(pgError(error).message ?? "Database error"), pgError(error));
  }
}

export async function serviceRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await rpcAsService<T>(fn, args ?? {});
  } catch (error) {
    throw Object.assign(new Error(pgError(error).message ?? "Database error"), pgError(error));
  }
}

export function requireFound<T>(value: T | null | undefined): T {
  if (value == null) throw new AppError("not_found", "Not found");
  return value;
}
