import { describe, expect, it } from "vitest";

describe("local supabase", () => {
  it("responds on the local API port", async () => {
    const response = await fetch("http://127.0.0.1:54321/auth/v1/health");
    expect(response.ok).toBe(true);
  });
});
