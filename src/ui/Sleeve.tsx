import { normalizeText } from "@/core/normalize";

const TONES = [
  ["#E7D3C4", "#1C1B19"],
  ["#D9C7B0", "#1C1B19"],
  ["#CDBBA6", "#1C1B19"],
  ["#E4D8C8", "#1C1B19"],
  ["#D2C2AE", "#1C1B19"],
  ["#EADFD0", "#1C1B19"],
  ["#C9B8A4", "#1C1B19"],
  ["#DDD0C0", "#1C1B19"],
] as const;

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function Sleeve({
  title,
  artist,
  artworkUrl,
}: {
  title: string;
  artist: string;
  artworkUrl?: string | null;
}) {
  if (artworkUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={artworkUrl}
        alt=""
        className="aspect-square w-full rounded-[2px] object-cover bg-surface"
      />
    );
  }
  const key = `${normalizeText(artist)}|${normalizeText(title)}`;
  const n = hash(key);
  const tone = TONES[n % TONES.length]!;
  const layout = n % 3;
  return (
    <div
      aria-hidden="true"
      className="aspect-square w-full rounded-[2px] p-3 flex flex-col justify-between"
      style={{ background: tone[0], color: tone[1] }}
    >
      <p className={`font-display leading-tight ${layout === 0 ? "text-lg" : "text-base"}`}>{title}</p>
      <p className="text-sm opacity-80">{artist}</p>
    </div>
  );
}
