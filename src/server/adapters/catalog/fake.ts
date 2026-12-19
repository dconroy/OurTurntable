import type { CatalogAdapter, CatalogRelease } from "./types";

const FIXTURES: CatalogRelease[] = [
  {
    provider: "fake",
    artworkRef: null,
    releaseGroupId: "11111111-1111-4111-8111-111111111111",
    releaseId: "11111111-1111-4111-8111-111111111112",
    title: "Night Ferry",
    artist: "The Buoys",
    year: 1987,
    barcode: "012345678905",
    catalogNumber: "BUOY-001",
    format: "Vinyl",
    tracks: [
      { discNumber: 1, ordinal: 1, positionText: "A1", side: "A", title: "Harbor Lights", durationMs: 225000 },
      { discNumber: 1, ordinal: 2, positionText: "A2", side: "A", title: "Night Ferry", durationMs: 198000 },
      { discNumber: 1, ordinal: 3, positionText: "B1", side: "B", title: "Low Tide", durationMs: 242000 },
      { discNumber: 1, ordinal: 4, positionText: "B2", side: "B", title: "Foghorn", durationMs: null },
    ],
  },
  {
    provider: "fake",
    artworkRef: null,
    releaseGroupId: "11111111-1111-4111-8111-111111111111",
    releaseId: "11111111-1111-4111-8111-111111111113",
    title: "Night Ferry",
    artist: "The Buoys",
    year: 2012,
    barcode: "012345678905",
    catalogNumber: "BUOY-001-RE",
    format: "Vinyl",
    tracks: [
      { discNumber: 1, ordinal: 1, positionText: "A1", side: "A", title: "Harbor Lights", durationMs: 225000 },
      { discNumber: 1, ordinal: 2, positionText: "A2", side: "A", title: "Night Ferry", durationMs: 198000 },
      { discNumber: 1, ordinal: 3, positionText: "B1", side: "B", title: "Low Tide", durationMs: 242000 },
      { discNumber: 1, ordinal: 4, positionText: "B2", side: "B", title: "Foghorn", durationMs: 180000 },
      { discNumber: 1, ordinal: 5, positionText: "B3", side: "B", title: "Bonus Wake", durationMs: 160000 },
    ],
  },
];

export const fakeCatalog: CatalogAdapter = {
  async search(query: string) {
    const q = query.toLowerCase();
    return FIXTURES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        item.tracks.some((t) => t.title.toLowerCase().includes(q)),
    );
  },
  async lookupBarcode(barcode: string) {
    const digits = barcode.replace(/\D/g, "");
    return FIXTURES.filter((item) => item.barcode === digits || item.barcode === digits.replace(/^0/, ""));
  },
  async lookupRelease(releaseId: string) {
    return FIXTURES.find((item) => item.releaseId === releaseId) ?? null;
  },
};
