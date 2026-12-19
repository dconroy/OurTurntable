import { expect, test } from "@playwright/test";

test("landing page is branded and does not overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your records, together." })).toBeVisible();
  await expect(page.getByText("Our Turntable")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(overflow).toBe(true);
});
