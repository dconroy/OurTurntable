import { AppError } from "@/core/errors";
import type { AppSupabase } from "./supabase";

export async function rpc<T>(
  supabase: AppSupabase,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, (args ?? {}) as never);
  if (error) {
    const detail = (error as { details?: string }).details ?? "";
    throw Object.assign(new Error(error.message), {
      details: detail,
      code: error.code,
    });
  }
  return data as T;
}

export function requireFound<T>(value: T | null | undefined): T {
  if (value == null) throw new AppError("not_found", "Not found");
  return value;
}
