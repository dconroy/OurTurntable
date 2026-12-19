import { describe, expect, it } from "vitest";
import { bestRank, classifyMatch, jaroWinkler, rankMatch, scoreCatalogCandidate } from "./ranking";

describe("rankMatch", () => {
  it("ranks exact, prefix, then substring", () => {
    expect(rankMatch("Harbor Lights", "harbor lights")).toBe("exact");
    expect(rankMatch("Harbor Lights", "harbor")).toBe("prefix");
    expect(rankMatch("Night Harbor Lights", "harbor")).toBe("substring");
    expect(rankMatch("Night Ferry", "zzz")).toBeNull();
  });
});

describe("bestRank", () => {
  it("picks the strongest field", () => {
    expect(bestRank(["Night Ferry", "Harbor Lights"], "harbor")).toBe(2);
  });
});

describe("jaroWinkler", () => {
  it("scores identical normalized strings as 1", () => {
    expect(jaroWinkler("The Buoys", "the buoys")).toBe(1);
  });
});

describe("scoreCatalogCandidate", () => {
  it("boosts barcode matches", () => {
    const query = { title: "Night Ferry", artist: "The Buoys", barcode: "012345678905" };
    const withBarcode = scoreCatalogCandidate(query, {
      title: "Night Ferry",
      artist: "The Buoys",
      barcode: "012345678905",
      format: "Vinyl",
      primaryType: "Album",
    });
    const without = scoreCatalogCandidate(query, {
      title: "Night Ferry",
      artist: "The Buoys",
      format: "Vinyl",
      primaryType: "Album",
    });
    expect(withBarcode).toBeGreaterThan(without);
  });
});

describe("classifyMatch", () => {
  it("requires a clear lead for ready", () => {
    expect(classifyMatch([0.92, 0.7])).toBe("ready");
    expect(classifyMatch([0.92, 0.88])).toBe("needs_review");
    expect(classifyMatch([0.5])).toBe("needs_review");
  });
});
