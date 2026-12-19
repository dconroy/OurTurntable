import { expect, test } from "@playwright/test";

test("landing page is branded and does not overflow", async ({ page }) => {
  const response = await page.goto("/");
  const images = response?.headers()["content-security-policy"]?.split(";").find((rule) => rule.trim().startsWith("img-src "));
  expect(images?.trim().split(/\s+/)).toEqual(expect.arrayContaining([
    "https://coverartarchive.org", "https://archive.org", "https://*.archive.org",
  ]));
  await expect(page.getByRole("heading", { name: "Your records, together." })).toBeVisible();
  await expect(page.getByText("Our Turntable")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(overflow).toBe(true);
});
