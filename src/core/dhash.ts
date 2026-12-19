/** 64-bit difference hash from a 9x8 grayscale sample. */
export function dHashFromGray(pixels: Uint8Array, width = 9, height = 8): bigint {
  if (pixels.length < width * height) {
    throw new Error("dHash sample is too small");
  }
  let hash = 0n;
  let bit = 0n;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const left = pixels[y * width + x] ?? 0;
      const right = pixels[y * width + x + 1] ?? 0;
      if (left > right) hash |= 1n << bit;
      bit += 1n;
    }
  }
  return hash;
}

export function hammingDistance(a: bigint, b: bigint): number {
  let x = a ^ b;
  let count = 0;
  while (x > 0n) {
    count += Number(x & 1n);
    x >>= 1n;
  }
  return count;
}

export function isNearDuplicate(a: bigint, b: bigint, maxDistance = 8): boolean {
  return hammingDistance(a, b) <= maxDistance;
}
