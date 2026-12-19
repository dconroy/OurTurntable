import { AppError } from "@/core/errors";
import { createBearerClient, createUserClient, type AppSupabase } from "./supabase";

export type AuthContext = {
  userId: string;
  email: string | null;
  supabase: AppSupabase;
  via: "cookie" | "bearer";
};

export async function getAuthContext(request?: Request): Promise<AuthContext> {
  const header = request?.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    const supabase = createBearerClient(token);
    const { data, error } = await supabase.auth.getClaims(token);
    const sub = data?.claims?.sub;
    if (error || !sub) {
      throw new AppError("unauthenticated", "Sign in required");
    }
    return {
      userId: sub,
      email: typeof data.claims.email === "string" ? data.claims.email : null,
      supabase,
      via: "bearer",
    };
  }

  const supabase = await createUserClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) {
    throw new AppError("unauthenticated", "Sign in required");
  }
  return {
    userId: sub,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    supabase,
    via: "cookie",
  };
}

export async function getOptionalAuth(request?: Request): Promise<AuthContext | null> {
  try {
    return await getAuthContext(request);
  } catch (error) {
    if (error instanceof AppError && error.code === "unauthenticated") return null;
    throw error;
  }
}
