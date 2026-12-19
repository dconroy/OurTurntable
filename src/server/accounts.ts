import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/core/errors";
import { queryAsService } from "./db";
import { sendMail } from "./mail";
import { hashPassword, verifyPassword } from "./password";
import { getEnv } from "./env";
import { createSession } from "./session";

function digest(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function signUp(email: string, password: string, displayName: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const existing = await queryAsService<{ id: string }>(`select id from public.users where email = $1`, [
    normalized,
  ]);
  if (existing[0]) {
    throw new AppError("invalid_input", "Could not create the account");
  }
  const users = await queryAsService<{ id: string }>(
    `insert into public.users (email, password_hash) values ($1, $2) returning id`,
    [normalized, passwordHash],
  );
  const userId = users[0]!.id;
  await queryAsService(`insert into public.profiles (id, display_name) values ($1, $2)`, [
    userId,
    displayName.trim(),
  ]);
  await queryAsService(`insert into public.user_preferences (user_id) values ($1)`, [userId]);
  await sendVerifyEmail(userId, normalized);
}

async function sendVerifyEmail(userId: string, email: string): Promise<void> {
  const token = newToken();
  await queryAsService(
    `insert into public.email_tokens (user_id, purpose, token_digest, expires_at)
     values ($1, 'verify', $2, now() + interval '24 hours')`,
    [userId, digest(token)],
  );
  const url = `${getEnv().APP_URL}/auth/confirm?token_hash=${token}&type=email`;
  await sendMail(
    email,
    "Confirm your Our Turntable account",
    `Follow the link below to confirm this address for Our Turntable. You will be asked to press a button so email scanners cannot use the link.\n\n${url}\n`,
  );
}

export async function signIn(email: string, password: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const users = await queryAsService<{
    id: string;
    password_hash: string;
    email_verified_at: string | null;
  }>(`select id, password_hash, email_verified_at from public.users where email = $1`, [normalized]);
  const user = users[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    throw new AppError("unauthenticated", "Email or password is incorrect");
  }
  if (!user.email_verified_at) {
    throw new AppError("email_unverified", "Confirm your email before signing in");
  }
  return createSession(user.id);
}

export async function confirmEmail(token: string): Promise<string> {
  const rows = await queryAsService<{ id: string; user_id: string }>(
    `update public.email_tokens
     set used_at = now()
     where token_digest = $1 and purpose = 'verify' and used_at is null and expires_at > now()
     returning id, user_id`,
    [digest(token)],
  );
  const row = rows[0];
  if (!row) throw new AppError("invalid_input", "This link is invalid or has expired");
  await queryAsService(`update public.users set email_verified_at = now() where id = $1`, [row.user_id]);
  return createSession(row.user_id);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const users = await queryAsService<{ id: string }>(`select id from public.users where email = $1`, [
    normalized,
  ]);
  const user = users[0];
  if (!user) return;
  const token = newToken();
  await queryAsService(
    `insert into public.email_tokens (user_id, purpose, token_digest, expires_at)
     values ($1, 'reset', $2, now() + interval '2 hours')`,
    [user.id, digest(token)],
  );
  const url = `${getEnv().APP_URL}/auth/confirm?token_hash=${token}&type=recovery`;
  await sendMail(
    normalized,
    "Reset your Our Turntable password",
    `Follow the link below to choose a new password for Our Turntable. You will be asked to press a button so email scanners cannot use the link.\n\n${url}\n`,
  );
}

export async function confirmRecovery(token: string): Promise<string> {
  const rows = await queryAsService<{ user_id: string }>(
    `update public.email_tokens
     set used_at = now()
     where token_digest = $1 and purpose = 'reset' and used_at is null and expires_at > now()
     returning user_id`,
    [digest(token)],
  );
  const row = rows[0];
  if (!row) throw new AppError("invalid_input", "This link is invalid or has expired");
  return createSession(row.user_id);
}

export async function updatePassword(userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await queryAsService(`update public.users set password_hash = $2 where id = $1`, [userId, passwordHash]);
}

export async function createConfirmedUser(email: string, password: string, displayName: string) {
  const passwordHash = await hashPassword(password);
  const users = await queryAsService<{ id: string }>(
    `insert into public.users (email, password_hash, email_verified_at)
     values ($1, $2, now()) returning id`,
    [email.trim().toLowerCase(), passwordHash],
  );
  const userId = users[0]!.id;
  await queryAsService(`insert into public.profiles (id, display_name) values ($1, $2)`, [
    userId,
    displayName,
  ]);
  await queryAsService(`insert into public.user_preferences (user_id) values ($1)`, [userId]);
  return userId;
}
