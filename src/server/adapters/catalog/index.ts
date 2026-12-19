import { AppError } from "@/core/errors";
import { getEnv } from "@/server/env";
import { fakeCatalog } from "./fake";
import { musicbrainzCatalog } from "./musicbrainz";
import type { CatalogAdapter } from "./types";

export function getCatalogAdapter(): CatalogAdapter {
  const kind = getEnv().CATALOG_ADAPTER;
  if (kind === "fake") return fakeCatalog;
  if (kind === "musicbrainz") return musicbrainzCatalog;
  throw new AppError("adapter_unavailable", "Catalog lookup is unavailable. You can still add a record by hand.");
}

export type { CatalogAdapter, CatalogRelease } from "./types";
