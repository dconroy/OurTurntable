import { describe, expect, it } from "vitest";
import {
  equivalentBarcodes,
  isValidGtin,
  normalizeBarcode,
} from "./barcode";

describe("barcode", () => {
  it("accepts a valid UPC-A and its EAN-13 equivalent", () => {
    const upc = "012345678905";
    expect(isValidGtin(upc)).toBe(true);
    const a = normalizeBarcode(upc);
    const b = normalizeBarcode("0012345678905");
    expect(a?.gtin14).toBe("00012345678905");
    expect(b?.gtin14).toBe(a?.gtin14);
    expect(equivalentBarcodes(upc, "0012345678905")).toBe(true);
  });

  it("rejects invalid checksums", () => {
    expect(normalizeBarcode("012345678900")).toBeNull();
    expect(isValidGtin("123")).toBe(false);
  });

  it("retains leading zeros", () => {
    const parsed = normalizeBarcode("012345678905");
    expect(parsed?.upcA).toBe("012345678905");
    expect(parsed?.ean13).toBe("0012345678905");
  });
});
