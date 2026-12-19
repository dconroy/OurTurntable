export type CatalogRelease = {
  provider: "fake" | "musicbrainz";
  releaseGroupId: string | null;
  artworkRef: string | null;
  releaseId: string;
  title: string;
  artist: string;
  year: number | null;
  barcode: string | null;
  catalogNumber: string | null;
  format: string;
  tracks: Array<{
    discNumber: number;
    ordinal: number;
    positionText: string | null;
    side: string | null;
    title: string;
    durationMs: number | null;
  }>;
};

export type CatalogAdapter = {
  search(query: string): Promise<CatalogRelease[]>;
  lookupBarcode(barcode: string): Promise<CatalogRelease[]>;
  lookupRelease(releaseId: string): Promise<CatalogRelease | null>;
};
