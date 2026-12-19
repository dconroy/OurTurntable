export type ParsedTrack = {
  discNumber: number;
  ordinal: number;
  positionText: string | null;
  side: string | null;
  title: string;
  durationMs: number | null;
  raw: string;
  parsed: boolean;
};

const LINE =
  /^(?:(?:disc|cd)\s*(\d+)\s*[,:]?\s*)?(?:(?:side\s+)?([A-Za-z])\s*)?(\d{1,2})(?:[.)\s:-]+|\s+)(.+?)(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?\s*$/i;
const PLAIN = /^(.+?)(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?\s*$/;

function parseDuration(value: string | undefined): number | null {
  if (!value) return null;
  const parts = value.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return ((parts[0] ?? 0) * 60 + (parts[1] ?? 0)) * 1000;
  if (parts.length === 3) {
    return ((parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0)) * 1000;
  }
  return null;
}

export function parseTracklist(text: string): ParsedTrack[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const tracks: ParsedTrack[] = [];
  let disc = 1;
  let ordinalOnDisc = 0;
  let currentSide: string | null = null;

  for (const raw of lines) {
    const sideOnly = raw.match(/^(?:side\s*)?([A-Za-z])\s*:?\s*$/i);
    if (sideOnly?.[1]) {
      currentSide = sideOnly[1].toUpperCase();
      continue;
    }
    const discOnly = raw.match(/^(?:disc|cd)\s*(\d+)\s*:?\s*$/i);
    if (discOnly?.[1]) {
      disc = Number(discOnly[1]);
      ordinalOnDisc = 0;
      currentSide = null;
      continue;
    }

    const match = raw.match(LINE);
    ordinalOnDisc += 1;
    if (!match) {
      const plain = raw.match(PLAIN);
      tracks.push({
        discNumber: disc,
        ordinal: ordinalOnDisc,
        positionText: currentSide,
        side: currentSide,
        title: (plain?.[1] ?? raw).trim(),
        durationMs: parseDuration(plain?.[2]),
        raw,
        parsed: Boolean(plain?.[1]),
      });
      continue;
    }

    const discFromLine = match[1] ? Number(match[1]) : disc;
    if (discFromLine !== disc) {
      disc = discFromLine;
      ordinalOnDisc = 1;
    }
    const side = match[2] ? match[2].toUpperCase() : currentSide;
    if (match[2]) currentSide = side;
    const positionNum = match[3] ?? null;
    const title = (match[4] ?? raw).trim();
    const durationMs = parseDuration(match[5]);
    const positionText =
      side && positionNum ? `${side}${positionNum}` : positionNum ? positionNum : side;

    tracks.push({
      discNumber: disc,
      ordinal: ordinalOnDisc,
      positionText,
      side,
      title,
      durationMs,
      raw,
      parsed: Boolean(title),
    });
  }

  return tracks;
}

export function formatDuration(durationMs: number | null): string {
  if (durationMs == null) return "—";
  const total = Math.round(durationMs / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
