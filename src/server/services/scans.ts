import { AppError } from "@/core/errors";
import type { AuthContext } from "../auth";
import { queryAsUser } from "../db";
import { rpc } from "../rpc";
import { validateAndNormalizeJpeg } from "../images";
import { logEvent } from "../log";
import { getObject, putObject } from "../storage";

export async function startSession(
  auth: AuthContext,
  householdId: string,
  defaultLocation: string | null,
  defaultOwnerUserId: string | null,
) {
  return rpc(auth, "start_scan_session", {
    p_household_id: householdId,
    p_default_location: defaultLocation,
    p_default_owner_user_id: defaultOwnerUserId,
  });
}

export async function finishSession(auth: AuthContext, sessionId: string) {
  return rpc(auth, "finish_scan_session", { p_session_id: sessionId });
}

export async function getSession(auth: AuthContext, sessionId: string) {
  const sessions = await queryAsUser(auth.userId, `select * from public.scan_sessions where id = $1`, [
    sessionId,
  ]);
  const session = sessions[0];
  if (!session) throw new AppError("not_found", "Not found");
  const items = await queryAsUser(
    auth.userId,
    `select * from public.scan_items where session_id = $1 order by created_at`,
    [sessionId],
  );
  const captures = await queryAsUser(
    auth.userId,
    `select id, capture_uuid, sequence, image_expires_at
     from public.scan_captures where session_id = $1 order by sequence`,
    [sessionId],
  );
  return { session, items, captures };
}

export async function listReview(auth: AuthContext, householdId: string) {
  const membership = await queryAsUser(
    auth.userId,
    `select role from public.memberships where household_id = $1 and user_id = $2`,
    [householdId, auth.userId],
  );
  if (!membership[0]) throw new AppError("not_found", "Not found");
  return queryAsUser(
    auth.userId,
    `select * from public.scan_items
     where household_id = $1 and state not in ('saved', 'discarded')
     order by created_at`,
    [householdId],
  );
}

export async function uploadCapture(
  auth: AuthContext,
  sessionId: string,
  captureUuid: string,
  file: Buffer,
  perceptualHash: string | null,
) {
  const sessions = await queryAsUser<{ household_id: string }>(
    auth.userId,
    `select * from public.scan_sessions where id = $1`,
    [sessionId],
  );
  const session = sessions[0];
  if (!session) throw new AppError("not_found", "Not found");

  const { jpeg, thumb } = await validateAndNormalizeJpeg(file);
  const imageKey = `${session.household_id}/${sessionId}/${captureUuid}.jpg`;
  const thumbKey = `${session.household_id}/${sessionId}/${captureUuid}-thumb.jpg`;
  await putObject(imageKey, jpeg, "image/jpeg");
  await putObject(thumbKey, thumb, "image/jpeg");

  const result = await rpc(auth, "ack_capture", {
    p_household_id: session.household_id,
    p_session_id: sessionId,
    p_capture_uuid: captureUuid,
    p_image_key: imageKey,
    p_thumb_key: thumbKey,
    p_perceptual_hash: perceptualHash,
  });
  logEvent("capture_acknowledged", { household: session.household_id });
  return result;
}

export async function retryScan(auth: AuthContext, itemId: string, expectedVersion: number) {
  return rpc(auth, "retry_scan", {
    p_item_id: itemId,
    p_expected_version: expectedVersion,
  });
}

export async function discardScan(auth: AuthContext, itemId: string, expectedVersion: number) {
  return rpc(auth, "discard_scan", {
    p_item_id: itemId,
    p_expected_version: expectedVersion,
  });
}

export async function reviewScan(
  auth: AuthContext,
  itemId: string,
  input: {
    expectedVersion: number;
    artistKind?: string;
    artistCredit?: string | null;
    title?: string;
    location?: string | null;
    duplicateDecision?: string | null;
  },
) {
  const result = await rpc<Record<string, unknown>>(auth, "review_scan", {
    p_item_id: itemId,
    p_expected_version: input.expectedVersion,
    p_artist_kind: input.artistKind ?? "credited",
    p_artist_credit: input.artistCredit ?? null,
    p_title: input.title ?? "",
    p_location: input.location ?? null,
    p_duplicate_decision: input.duplicateDecision ?? null,
  });
  if (result?.duplicate || result?.archived) {
    throw new AppError("duplicate", "This album is already on your shelf", { details: result });
  }
  logEvent("copy_saved", {});
  return result;
}

export async function readThumbnail(auth: AuthContext, captureId: string) {
  const captures = await queryAsUser<{
    id: string;
    household_id: string;
    session_id: string;
    capture_uuid: string;
    image_expires_at: string | null;
  }>(
    auth.userId,
    `select id, household_id, session_id, capture_uuid, image_expires_at
     from public.scan_captures where id = $1`,
    [captureId],
  );
  const capture = captures[0];
  if (!capture) throw new AppError("not_found", "Not found");
  if (capture.image_expires_at && new Date(capture.image_expires_at) < new Date()) {
    throw new AppError("not_found", "This photo has expired. Take a new one.");
  }
  const key = `${capture.household_id}/${capture.session_id}/${capture.capture_uuid}-thumb.jpg`;
  const data = await getObject(key);
  if (!data) throw new AppError("not_found", "Not found");
  return data;
}
