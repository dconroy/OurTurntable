import { queryAsService } from "./db";
import { serviceRpc } from "./rpc";
import { getVisionAdapter } from "./adapters/vision";
import { getCatalogAdapter } from "./adapters/catalog";
import { albumReference } from "./adapters/catalog/reference";
import { logEvent } from "./log";
import { deleteObjects, getObject } from "./storage";

type ClaimedJob = {
  id: number;
  kind: string;
  target_id: string;
  target_version: number;
  lease_token: string;
  household_id: string;
};

export async function processAvailableJobs(limit = 5): Promise<number> {
  let processed = 0;
  for (let i = 0; i < limit; i += 1) {
    const claimed = await serviceRpc<ClaimedJob | null>("worker_claim_job", { p_lease_seconds: 60 });
    if (!claimed) break;
    processed += 1;
    try {
      if (claimed.kind === "recognize") {
        await recognize(claimed);
      } else if (claimed.kind === "enrich") {
        await enrich(claimed);
      } else {
        await serviceRpc("worker_fail_job", {
          p_job_id: claimed.id,
          p_lease_token: claimed.lease_token,
          p_error_code: "unknown_kind",
          p_retry: false,
        });
      }
    } catch (err) {
      await serviceRpc("worker_fail_job", {
        p_job_id: claimed.id,
        p_lease_token: claimed.lease_token,
        p_error_code: "worker_error",
        p_retry: true,
      });
      logEvent("job_failed", { kind: claimed.kind });
      console.error(err instanceof Error ? err.message : "worker_error");
    }
  }
  await sweepExpiredImages();
  return processed;
}

async function recognize(job: ClaimedJob) {
  const items = await queryAsService<{
    id: string;
    capture_id: string;
  }>(`select * from public.scan_items where id = $1`, [job.target_id]);
  const item = items[0];
  if (!item) return;
  const captures = await queryAsService<{ image_key: string | null }>(
    `select * from public.scan_captures where id = $1`,
    [item.capture_id],
  );
  const capture = captures[0];
  if (!capture?.image_key) {
    await serviceRpc("worker_complete_job", {
      p_job_id: job.id,
      p_lease_token: job.lease_token,
      p_item_id: item.id,
      p_expected_version: job.target_version,
      p_state: "failed",
      p_candidates: null,
      p_failure_code: "missing_image",
    });
    return;
  }
  const bytes = await getObject(capture.image_key);
  if (!bytes) throw new Error("download_failed");
  const vision = await getVisionAdapter().recognize(bytes, "image/jpeg");
  let state: "ready" | "needs_review" = "needs_review";
  if (vision.title && vision.artist && !vision.uncertain) state = "ready";
  await serviceRpc("worker_complete_job", {
    p_job_id: job.id,
    p_lease_token: job.lease_token,
    p_item_id: item.id,
    p_expected_version: job.target_version,
    p_state: state,
    p_candidates: vision,
    p_failure_code: "",
  });
  logEvent("candidate_returned", { state });
}

async function enrich(job: ClaimedJob) {
  const copies = await queryAsService<{ id: string; album_id: string }>(
    `select * from public.copies where id = $1`,
    [job.target_id],
  );
  const copy = copies[0];
  if (!copy) return;
  const albums = await queryAsService<{ artist_credit: string | null; title: string; release_group_id: string | null }>(
    `select * from public.albums where id = $1`,
    [copy.album_id],
  );
  const album = albums[0];
  if (!album) return;
  const results = await getCatalogAdapter().search(album.title);
  const best = albumReference(album, results);
  if (best) {
    await serviceRpc("worker_apply_enrichment", {
      p_copy_id: copy.id,
      p_provider_release_id: best.releaseId,
      p_release_year: best.year ?? 0,
      p_barcode_raw: best.barcode ?? "",
      p_catalog_number: best.catalogNumber ?? "",
      p_tracks: best.tracks,
      p_artwork_ref: best.artworkRef ?? "",
    });
  }
  await serviceRpc("worker_finish_job", {
    p_job_id: job.id,
    p_lease_token: job.lease_token,
  });
}

async function sweepExpiredImages() {
  const expired = await queryAsService<{
    id: string;
    image_key: string | null;
    thumb_key: string | null;
  }>(
    `select id, image_key, thumb_key
     from public.scan_captures
     where image_expires_at < now()
     limit 20`,
  );
  for (const row of expired) {
    const keys = [row.image_key, row.thumb_key].filter(Boolean) as string[];
    if (keys.length) await deleteObjects(keys);
    await queryAsService(`update public.scan_captures set image_key = null, thumb_key = null where id = $1`, [
      row.id,
    ]);
  }
}
