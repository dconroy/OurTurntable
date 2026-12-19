const EDITION_SUFFIX =
  /\s*[\(\[](?:remaster(?:ed)?|deluxe|expanded|anniversary|edition|bonus|explicit|clean)[^\)\]]*[\)\]]/gi;

export function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&|\+/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeForCompare(value: string): string {
  return normalizeText(value.replace(EDITION_SUFFIX, " "));
}

export function stripLeadingArticle(value: string): string {
  return value.replace(/^(the|a|an)\s+/i, "").trim();
}

export function matchKey(
  artistKind: "credited" | "various" | "unknown",
  artistCredit: string | null | undefined,
  title: string,
): string {
  const artist =
    artistKind === "credited" ? normalizeText(artistCredit ?? "") : artistKind;
  return `${artistKind}:${artist}|${normalizeText(title)}`;
}

export function artistLabel(
  artistKind: "credited" | "various" | "unknown",
  artistCredit: string | null | undefined,
): string {
  if (artistKind === "various") return "Various Artists";
  if (artistKind === "unknown") return "Unknown artist";
  return artistCredit?.trim() || "Unknown artist";
}
