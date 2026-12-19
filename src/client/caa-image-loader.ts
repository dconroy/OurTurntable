type LoaderArgs = {
  src: string;
  width: number;
  quality?: number;
};

export default function caaImageLoader({ src, width }: LoaderArgs): string {
  if (!src.includes("coverartarchive.org") && !src.includes("archive.org")) {
    return src;
  }
  const size = width <= 250 ? 250 : width <= 500 ? 500 : 1200;
  return src.replace(/-(?:250|500|1200)(?=\.[a-z]+)?$/i, `-${size}`);
}
