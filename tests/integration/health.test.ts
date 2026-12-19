import { describe, expect, it } from "vitest";
import { queryAsService } from "../../src/server/db";

describe("local database", () => {
  it("answers a simple query", async () => {
    const rows = await queryAsService<{ ok: number }>("select 1 as ok");
    expect(rows[0]?.ok).toBe(1);
  });
});
