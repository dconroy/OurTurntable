import { createHash } from "node:crypto";
import type { VisionAdapter } from "./types";

export const fakeVision: VisionAdapter = {
  async recognize(image: Buffer) {
    const hash = createHash("sha256").update(image).digest("hex");
    if (hash.startsWith("00") || image.length < 32) {
      return {
        artist: null,
        title: null,
        visibleText: [],
        catalogNumber: null,
        barcode: null,
        uncertain: true,
      };
    }
    return {
      artist: "The Buoys",
      title: "Night Ferry",
      visibleText: ["Night Ferry", "The Buoys"],
      catalogNumber: null,
      barcode: null,
      uncertain: false,
    };
  },
};
