import { describe, expect, it } from "vitest";
import { escapeCsvCell, toCsv } from "./csv";

describe("csv", () => {
  it("escapes spreadsheet formulas", () => {
    expect(escapeCsvCell("=CMD()")).toBe(`"'=CMD()"`);
    expect(escapeCsvCell("+1")).toBe(`"'+1"`);
    expect(escapeCsvCell("@sum")).toBe(`"'@sum"`);
  });

  it("quotes every field", () => {
    expect(toCsv(["title"], [["Night Ferry"]])).toBe(`"title"\r\n"Night Ferry"\r\n`);
  });
});
