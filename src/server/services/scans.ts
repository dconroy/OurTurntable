import { AppError } from "@/core/errors";
import type { AuthContext } from "../auth";
import { rpc } from "../rpc";
import { createServiceClient } from "../supabase";
import { validateAndNormalizeJpeg } from "../images";
import { logEvent } from "../log";

const BUCKET = "scans";

export async function startSession(
  auth: AuthContext,
  householdId: string,
  defaultLocation: string | null,
  defaultOwnerUserId: string | null,
) {
  return rpc(auth.supabase, "start_scan_session", {
    p_household_id: householdId,
    p_default_location: defaultLocation,
    p_default_owner_user_id: defaultOwnerUserId,
  });
}

export async function finishSession(auth: AuthContext, sessionId: string) {
  return rpc(auth.supabase, "finish_scan_session", { p_session_id: sessionId });
}

export async function getSession(auth: AuthContext, sessionId: string) {
  const { data: session } = await auth.supabase
    .from("scan_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) throw new AppError("not_found", "Not found");
  const { data: items } = await auth.supabase
    .from("scan_items")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at");
  const { data: captures } = await auth.supabase
    .from("scan_captures")
    .select("id, capture_uuid, sequence, image_expires_at")
    .eq("session_id", sessionId)
    .order("sequence");
  return { session, items: items ?? [], captures: captures ?? [] };
}

export async function listReview(auth: AuthContext, householdId: string) {
  const { data: membership } = await auth.supabase
    .from("memberships")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", auth.userId)
    .maybeSingle();
  if (!membership) throw new AppError("not_found", "Not found");
  const { data, error } = await auth.supabase
    .from("scan_items")
    .select("*")
    .eq("household_id", householdId)
    .not("state", "in", "(saved,discarded)")
    .order("created_at");
  if (error) throw error;
  return data ?? [];
}

export async function uploadCapture(
  auth: AuthContext,
  sessionId: string,
  captureUuid: string,
  file: Buffer,
  perceptualHash: string | null,
) {
  const { data: session } = await auth.supabase
    .from("scan_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) throw new AppError("not_found", "Not found");

  const { jpeg, thumb } = await validateAndNormalizeJpeg(file);
  const imageKey = `${session.household_id}/${sessionId}/${captureUuid}.jpg`;
  const thumbKey = `${session.household_id}/${sessionId}/${captureUuid}-thumb.jpg`;
  const service = createServiceClient();
  const up1 = await service.storage.from(BUCKET).upload(imageKey, jpeg, {
    contentType: "image/jpeg",
    upsert: true,
  });
  const up2 = await service.storage.from(BUCKET).upload(thumbKey, thumb, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (up1.error || up2.error) {
    throw new AppError("internal", "Could not store the photo", { retryable: true });
  }

  const result = await rpc(auth.supabase, "ack_capture", {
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
  return rpc(auth.supabase, "retry_scan", {
    p_item_id: itemId,
    p_expected_version: expectedVersion,
  });
}

export async function discardScan(auth: AuthContext, itemId: string, expectedVersion: number) {
  return rpc(auth.supabase, "discard_scan", {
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
  const result = await rpc<Record<string, unknown>>(auth.supabase, "review_scan", {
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
  const { data: capture } = await auth.supabase
    .from("scan_captures")
    .select("id, household_id, session_id, capture_uuid, image_expires_at")
    .eq("id", captureId)
    .maybeSingle();
  if (!capture) throw new AppError("not_found", "Not found");
  if (capture.image_expires_at && new Date(capture.image_expires_at) < new Date()) {
    throw new AppError("not_found", "This photo has expired. Take a new one.");
  }
  const service = createServiceClient();
  const key = `${capture.household_id}/${capture.session_id}/${capture.capture_uuid}-thumb.jpg`;
  const { data, error } = await service.storage.from(BUCKET).download(key);
  if (error || !data) throw new AppError("not_found", "Not found");
  return Buffer.from(await data.arrayBuffer());
}
