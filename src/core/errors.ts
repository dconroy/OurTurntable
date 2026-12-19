export const ERROR_CODES = [
  "unauthenticated",
  "forbidden",
  "not_found",
  "conflict",
  "stale_version",
  "duplicate",
  "invalid_input",
  "rate_limited",
  "invite_invalid",
  "invite_expired",
  "invite_revoked",
  "invite_replayed",
  "invite_wrong_account",
  "email_unverified",
  "owner_cannot_leave",
  "adapter_unavailable",
  "budget_exceeded",
  "internal",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiErrorBody = {
  error: {
    code: ErrorCode;
    message: string;
    retryable: boolean;
    details?: unknown;
  };
};

export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  stale_version: 409,
  duplicate: 409,
  invalid_input: 422,
  rate_limited: 429,
  invite_invalid: 404,
  invite_expired: 409,
  invite_revoked: 409,
  invite_replayed: 409,
  invite_wrong_account: 403,
  email_unverified: 403,
  owner_cannot_leave: 409,
  adapter_unavailable: 503,
  budget_exceeded: 429,
  internal: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly details?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    options?: { retryable?: boolean; details?: unknown },
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.retryable = options?.retryable ?? (code === "rate_limited" || code === "internal");
    this.details = options?.details;
  }

  get status(): number {
    return STATUS_BY_CODE[this.code];
  }

  toBody(): ApiErrorBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        retryable: this.retryable,
        details: this.details,
      },
    };
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
