import { NextResponse } from "next/server";
import { AppError, isAppError, type ErrorCode } from "@/core/errors";
import { allowedOrigins } from "./env";
import type { AuthContext } from "./auth";

const PG_CODE_MAP: Record<string, ErrorCode> = {
  unauthenticated: "unauthenticated",
  forbidden: "forbidden",
  not_found: "not_found",
  conflict: "conflict",
  stale_version: "stale_version",
  duplicate: "duplicate",
  invalid_input: "invalid_input",
  rate_limited: "rate_limited",
  invite_invalid: "invite_invalid",
  invite_expired: "invite_expired",
  invite_revoked: "invite_revoked",
  invite_replayed: "invite_replayed",
  invite_wrong_account: "invite_wrong_account",
  email_unverified: "email_unverified",
  owner_cannot_leave: "owner_cannot_leave",
};

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function jsonError(error: unknown): NextResponse {
  const app = toAppError(error);
  return NextResponse.json(app.toBody(), {
    status: app.status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error && typeof error === "object") {
    const maybe = error as { message?: string; details?: string; detail?: string; code?: string; hint?: string };
    const detail = maybe.details || maybe.detail || maybe.hint || "";
    const mapped = PG_CODE_MAP[detail] ?? PG_CODE_MAP[maybe.message ?? ""];
    if (mapped) {
      return new AppError(mapped, safeMessage(mapped, maybe.message));
    }
  }
  console.error("unhandled_error", error instanceof Error ? error.message : "unknown");
  return new AppError("internal", "Something went wrong", { retryable: true });
}

function safeMessage(code: ErrorCode, fallback?: string): string {
  if (fallback && fallback.length < 180 && !fallback.includes("SQL")) return fallback;
  switch (code) {
    case "unauthenticated":
      return "Sign in required";
    case "forbidden":
      return "You cannot do that";
    case "not_found":
      return "Not found";
    default:
      return "Request could not be completed";
  }
}

export function assertOrigin(request: Request, auth: AuthContext | null): void {
  if (auth?.via === "bearer") return;
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins().includes(origin)) {
    throw new AppError("forbidden", "Invalid request origin");
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("invalid_input", "Expected JSON body");
  }
}

export function parseOrThrow<T>(schema: { parse: (v: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value);
  } catch {
    throw new AppError("invalid_input", "Check the form and try again");
  }
}
