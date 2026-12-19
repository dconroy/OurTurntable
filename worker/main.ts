import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { createServiceClient } from "../src/server/supabase";
import { getVisionAdapter } from "../src/server/adapters/vision";
import { getCatalogAdapter } from "../src/server/adapters/catalog";
import { logEvent } from "../src/server/log";

const POLL_MS = 1500;

async function processJob() {
  const supabase = createServiceClient();
  const { data: job, error } = await supabase.rpc("worker_claim_job", { p_lease_seconds: 60 });
  if (error) {
    console.error("claim_failed", error.message);
    return;
  }
  if (!job) return;

  const claimed = job as {
    id: number;
    kind: string;
    target_id: string;
    target_version: number;
    lease_token: string;
    household_id: string;
  };

  try {
    if (claimed.kind === "recognize") {
      await recognize(claimed);
    } else if (claimed.kind === "enrich") {
      await enrich(claimed);
    } else {
      await supabase.rpc("worker_fail_job", {
        p_job_id: claimed.id,
        p_lease_token: claimed.lease_token,
        p_error_code: "unknown_kind",
        p_retry: false,
      });
    }
  } catch (err) {
    await supabase.rpc("worker_fail_job", {
      p_job_id: claimed.id,
      p_lease_token: claimed.lease_token,
      p_error_code: "worker_error",
      p_retry: true,
    });
    logEvent("job_failed", { kind: claimed.kind });
    console.error(err instanceof Error ? err.message : "worker_error");
  }
}

async function recognize(job: {
  id: number;
  target_id: string;
  target_version: number;
  lease_token: string;
}) {
  const supabase = createServiceClient();
  const { data: item } = await supabase.from("scan_items").select("*").eq("id", job.target_id).maybeSingle();
  if (!item) return;
  const { data: capture } = await supabase
    .from("scan_captures")
    .select("*")
    .eq("id", item.capture_id)
    .maybeSingle();
  if (!capture?.image_key) {
    await supabase.rpc("worker_complete_job", {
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
  const download = await supabase.storage.from("scans").download(capture.image_key);
  if (download.error || !download.data) {
    throw new Error("download_failed");
  }
  const bytes = Buffer.from(await download.data.arrayBuffer());
  const vision = await getVisionAdapter().recognize(bytes, "image/jpeg");
  let state: "ready" | "needs_review" = "needs_review";
  if (vision.title && vision.artist && !vision.uncertain) state = "ready";
  await supabase.rpc("worker_complete_job", {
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

async function enrich(job: {
  id: number;
  target_id: string;
  target_version: number;
  lease_token: string;
  household_id: string;
}) {
  const supabase = createServiceClient();
  const { data: copy } = await supabase.from("copies").select("*").eq("id", job.target_id).maybeSingle();
  if (!copy) return;
  const { data: album } = await supabase.from("albums").select("*").eq("id", copy.album_id).maybeSingle();
  if (!album) return;
  const results = await getCatalogAdapter().search(`${album.artist_credit ?? ""} ${album.title}`);
  const best = results[0];
  if (best) {
    await supabase.rpc("worker_apply_enrichment", {
      p_copy_id: copy.id,
      p_provider_release_id: best.releaseId,
      p_release_year: best.year ?? 0,
      p_barcode_raw: best.barcode ?? "",
      p_catalog_number: best.catalogNumber ?? "",
      p_tracks: best.tracks,
      p_artwork_ref: "",
    });
  }
  await supabase.rpc("worker_finish_job", {
    p_job_id: job.id,
    p_lease_token: job.lease_token,
  });
}

async function sweep() {
  const supabase = createServiceClient();
  const { data: expired } = await supabase
    .from("scan_captures")
    .select("id, image_key, thumb_key")
    .lt("image_expires_at", new Date().toISOString())
    .limit(20);
  for (const row of expired ?? []) {
    const keys = [row.image_key, row.thumb_key].filter(Boolean) as string[];
    if (keys.length) await supabase.storage.from("scans").remove(keys);
    await supabase.from("scan_captures").update({ image_key: null, thumb_key: null }).eq("id", row.id);
  }
}

async function loop() {
  logEvent("worker_started");
  for (;;) {
    await processJob();
    await sweep();
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

void loop();
