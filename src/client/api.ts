export class ApiError extends Error {
  code: string;
  retryable: boolean;
  details?: unknown;
  status: number;

  constructor(status: number, body: { error?: { code?: string; message?: string; retryable?: boolean; details?: unknown } }) {
    super(body.error?.message ?? "Request failed");
    this.status = status;
    this.code = body.error?.code ?? "internal";
    this.retryable = body.error?.retryable ?? false;
    this.details = body.error?.details;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
    credentials: "same-origin",
  });
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/csv")) {
    if (!response.ok) throw new ApiError(response.status, {});
    return (await response.text()) as T;
  }
  const json = contentType.includes("application/json") ? await response.json() : {};
  if (!response.ok) throw new ApiError(response.status, json);
  return json as T;
}
