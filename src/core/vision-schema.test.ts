import { describe, expect, it } from "vitest";
import { parseVisionResult } from "./vision-schema";

describe("parseVisionResult", () => {
  it("accepts a well-formed result", () => {
    const result = parseVisionResult({
      artist: "The Buoys",
      title: "Night Ferry",
      visibleText: ["Night Ferry"],
      catalogNumber: null,
      barcode: null,
      uncertain: false,
    });
    expect(result?.title).toBe("Night Ferry");
  });

  it("rejects malformed payloads", () => {
    expect(parseVisionResult({ artist: "x" })).toBeNull();
    expect(parseVisionResult("nope")).toBeNull();
  });

  it("strips control characters from visible text", () => {
    const result = parseVisionResult({
      artist: null,
      title: null,
      visibleText: ["Hello\u0000World", "\u202Eevil"],
      catalogNumber: null,
      barcode: null,
      uncertain: true,
    });
    expect(result?.visibleText).toEqual(["HelloWorld", "evil"]);
  });
});
