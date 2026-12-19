"use client";

import { useState } from "react";
import { normalizeText } from "@/core/normalize";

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
  const [failed, setFailed] = useState<string | null>(null);
  const key = `${normalizeText(artist)}|${normalizeText(title)}`;
  const n = hash(key);
  const layout = (n >>> 8) % 3;
  return (
    <div aria-hidden="true" className="record-jacket">
      {artworkUrl && failed !== artworkUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artworkUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(artworkUrl)}
        />
      ) : (
        <div className="jacket-print" data-tone={n % 6}>
          <p className="line-clamp-1 text-[6cqw] font-semibold uppercase tracking-wider">
            {artist}
          </p>
          <p className="mt-[4cqw] line-clamp-3 font-display text-[12cqw] leading-[0.98] tracking-tight">
            {title}
          </p>
          <svg
            className="absolute inset-x-0 bottom-0 w-full"
            viewBox="0 0 100 43"
            fill="none"
          >
            {Array.from({ length: 13 }, (_, i) => (
              <circle
                key={i}
                cx={layout === 0 ? 25 : 75}
                cy="50"
                r={10 + 3 * i}
                stroke="currentColor"
                strokeWidth={layout === 1 ? 2 : 1}
              />
            ))}
            <circle
              cx={layout === 0 ? 80 : 20}
              cy="24"
              r={layout === 2 ? 17 : 11}
              fill="currentColor"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
