import { AppError } from "@/core/errors";
import { readRequestSessionToken, readSessionUser } from "./session";

export type AuthContext = {
  userId: string;
  email: string | null;
  via: "cookie" | "bearer";
};

export async function getAuthContext(request?: Request): Promise<AuthContext> {
  const header = request?.headers.get("authorization");
  const via = header?.toLowerCase().startsWith("bearer ") ? "bearer" : "cookie";
  const token = await readRequestSessionToken(request);
  const session = await readSessionUser(token);
  if (!session) {
    throw new AppError("unauthenticated", "Sign in required");
  }
  if (!session.emailVerifiedAt) {
    throw new AppError("email_unverified", "Confirm your email before continuing");
  }
  return {
    userId: session.userId,
    email: session.email,
    via,
  };
}

export async function getOptionalAuth(request?: Request): Promise<AuthContext | null> {
  try {
    return await getAuthContext(request);
  } catch (error) {
    if (error instanceof AppError && (error.code === "unauthenticated" || error.code === "email_unverified")) {
      return null;
    }
    throw error;
  }
}
