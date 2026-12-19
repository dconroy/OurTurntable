import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { queryAsService } from "./db";

export const SESSION_COOKIE = "ot-session";

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

export async function createSession(userId: string): Promise<string> {
  const token = newSessionToken();
  await queryAsService(
    `insert into public.sessions (user_id, token_digest, expires_at)
     values ($1, $2, now() + interval '30 days')`,
    [userId, hashToken(token)],
  );
  return token;
}

export async function deleteSession(token: string): Promise<void> {
  await queryAsService(`delete from public.sessions where token_digest = $1`, [hashToken(token)]);
}

export async function readSessionUser(token: string | undefined): Promise<{
  userId: string;
  email: string;
  emailVerifiedAt: string | null;
} | null> {
  if (!token) return null;
  const rows = await queryAsService<{
    user_id: string;
    email: string;
    email_verified_at: string | null;
  }>(
    `select s.user_id, u.email, u.email_verified_at
     from public.sessions s
     join public.users u on u.id = s.user_id
     where s.token_digest = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return { userId: row.user_id, email: row.email, emailVerifiedAt: row.email_verified_at };
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function readRequestSessionToken(request?: Request): Promise<string | undefined> {
  const header = request?.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}
