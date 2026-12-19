import { describe, expect, it } from "vitest";
import { dHashFromGray, hammingDistance, isNearDuplicate } from "./dhash";

describe("dHash", () => {
  it("returns the same hash for identical samples", () => {
    const pixels = Uint8Array.from({ length: 72 }, (_, i) => i);
    const a = dHashFromGray(pixels);
    const b = dHashFromGray(pixels);
    expect(a).toBe(b);
    expect(hammingDistance(a, b)).toBe(0);
    expect(isNearDuplicate(a, b)).toBe(true);
  });
});
