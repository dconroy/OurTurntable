import { describe, expect, it } from "vitest";
import {
  artistLabel,
  matchKey,
  normalizeForCompare,
  normalizeText,
  stripLeadingArticle,
} from "./normalize";

describe("normalizeText", () => {
  it("folds case, accents and punctuation", () => {
    expect(normalizeText("  Café  del MAR ")).toBe("cafe del mar");
    expect(normalizeText("AC/DC")).toBe("ac dc");
    expect(normalizeText("Simon & Garfunkel")).toBe("simon and garfunkel");
    expect(normalizeText("Don't Stop")).toBe("dont stop");
  });
});

describe("normalizeForCompare", () => {
  it("strips edition suffixes for comparison only", () => {
    expect(normalizeForCompare("Night Ferry (Remastered)")).toBe("night ferry");
    expect(normalizeForCompare("Night Ferry [Deluxe Edition]")).toBe("night ferry");
  });
});

describe("stripLeadingArticle", () => {
  it("drops a leading article", () => {
    expect(stripLeadingArticle("The Buoys")).toBe("Buoys");
  });
});

describe("matchKey", () => {
  it("treats Various Artists as a distinct kind", () => {
    expect(matchKey("various", null, "Harbor Lights")).toBe(
      "various:various|harbor lights",
    );
  });
});

describe("artistLabel", () => {
  it("returns explicit labels", () => {
    expect(artistLabel("various", null)).toBe("Various Artists");
    expect(artistLabel("unknown", null)).toBe("Unknown artist");
    expect(artistLabel("credited", "The Buoys")).toBe("The Buoys");
  });
});
