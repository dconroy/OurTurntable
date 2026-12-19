import { normalizeText, stripLeadingArticle } from "./normalize";

export type RankKind = "exact" | "prefix" | "substring";

export function rankMatch(haystack: string, needle: string): RankKind | null {
  const h = normalizeText(haystack);
  const n = normalizeText(needle);
  if (!n) return null;
  if (h === n || stripLeadingArticle(h) === stripLeadingArticle(n)) return "exact";
  if (h.startsWith(n) || stripLeadingArticle(h).startsWith(stripLeadingArticle(n))) {
    return "prefix";
  }
  if (h.includes(n)) return "substring";
  return null;
}

const RANK_SCORE: Record<RankKind, number> = {
  exact: 3,
  prefix: 2,
  substring: 1,
};

export function bestRank(values: Array<string | null | undefined>, needle: string): number {
  let best = 0;
  for (const value of values) {
    if (!value) continue;
    const rank = rankMatch(value, needle);
    if (rank) best = Math.max(best, RANK_SCORE[rank]);
  }
  return best;
}

export function jaroWinkler(a: string, b: string): number {
  const s1 = normalizeText(a);
  const s2 = normalizeText(b);
  if (s1 === s2) return 1;
  if (!s1.length || !s2.length) return 0;

  const matchDistance = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const s1Matches = new Array<boolean>(s1.length).fill(false);
  const s2Matches = new Array<boolean>(s2.length).fill(false);
  let matches = 0;
  let transpositions = 0;

  for (let i = 0; i < s1.length; i += 1) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, s2.length);
    for (let j = start; j < end; j += 1) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches += 1;
      break;
    }
  }
  if (matches === 0) return 0;

  let k = 0;
  for (let i = 0; i < s1.length; i += 1) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k += 1;
    if (s1[i] !== s2[k]) transpositions += 1;
    k += 1;
  }

  const jaro =
    (matches / s1.length + matches / s2.length + (matches - transpositions / 2) / matches) /
    3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, s1.length, s2.length); i += 1) {
    if (s1[i] === s2[i]) prefix += 1;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

export type CatalogCandidate = {
  title: string;
  artist: string;
  barcode?: string | null;
  catalogNumber?: string | null;
  format?: string | null;
  primaryType?: string | null;
};

export function scoreCatalogCandidate(
  query: { title: string; artist: string; barcode?: string | null; catalogNumber?: string | null },
  candidate: CatalogCandidate,
): number {
  const title = jaroWinkler(query.title, candidate.title);
  const artist = jaroWinkler(query.artist, candidate.artist);
  let score = 0.4 * title + 0.35 * artist;
  if (query.barcode && candidate.barcode && query.barcode === candidate.barcode) score += 0.25;
  if (
    query.catalogNumber &&
    candidate.catalogNumber &&
    normalizeText(query.catalogNumber) === normalizeText(candidate.catalogNumber)
  ) {
    score += 0.15;
  }
  if (candidate.format && /vinyl|lp/i.test(candidate.format)) score += 0.05;
  if (candidate.primaryType && /album/i.test(candidate.primaryType)) score += 0.05;
  return Math.min(1, score);
}

export function classifyMatch(
  scores: number[],
): "ready" | "needs_review" {
  const sorted = [...scores].sort((a, b) => b - a);
  const top = sorted[0] ?? 0;
  const second = sorted[1] ?? 0;
  if (top >= 0.85 && top - second >= 0.1) return "ready";
  return "needs_review";
}
