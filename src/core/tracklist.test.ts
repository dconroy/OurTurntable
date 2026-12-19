import { describe, expect, it } from "vitest";
import { formatDuration, parseTracklist } from "./tracklist";

describe("parseTracklist", () => {
  it("parses side-aware lines and keeps unknown durations null", () => {
    const tracks = parseTracklist(`A1 Harbor Lights 3:45
A2 Night Ferry
Side B
B1 Low Tide 4:02
B2 Foghorn`);
    expect(tracks).toHaveLength(4);
    expect(tracks[0]).toMatchObject({
      side: "A",
      positionText: "A1",
      title: "Harbor Lights",
      durationMs: 225000,
    });
    expect(tracks[1]?.durationMs).toBeNull();
    expect(tracks[3]).toMatchObject({ side: "B", positionText: "B2", title: "Foghorn" });
  });

  it("never infers sides by splitting the list in half", () => {
    const tracks = parseTracklist(`One
Two
Three
Four`);
    expect(tracks.every((t) => t.side === null)).toBe(true);
  });

  it("keeps unparsed lines", () => {
    const tracks = parseTracklist("???");
    expect(tracks[0]?.title).toBe("???");
  });
});

describe("formatDuration", () => {
  it("shows an em dash for unknown durations", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(225000)).toBe("3:45");
  });
});
