import { expect, test } from "@playwright/test";
import { createConfirmedUser } from "./helpers";

test("signed-in member can create a household, add a record and find a song", async ({ page }) => {
  const user = await createConfirmedUser(`e2e-${crypto.randomUUID()}@example.com`);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your households" })).toBeVisible();

  await page.getByLabel("Name your library").fill("E2E shelf");
  await page.getByRole("button", { name: "Create household" }).click();
  await expect(page.getByRole("heading", { name: "Add a record" })).toBeVisible();

  await page.getByLabel("Artist", { exact: true }).fill("The Buoys");
  await page.getByLabel("Title", { exact: true }).fill("Night Ferry");
  await page.getByLabel("Location").fill("Drawer 3");
  await page.getByLabel("Tracks, one per line. Example: A1 Harbor Lights 3:45").fill("A1 Harbor Lights 3:45\nB2 Foghorn");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Night Ferry" })).toBeVisible();

  await page.getByRole("link", { name: "Library" }).first().click();
  await page.getByPlaceholder("Artist, album or song").fill("foghorn");
  await expect(page.getByRole("link", { name: /Night Ferry/ }).first()).toBeVisible();
  await expect(page.getByText("Drawer 3").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflow).toBe(true);
});

test("sign-in and library routes do not overflow", async ({ page }) => {
  await page.goto("/sign-in");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflow).toBe(true);
});
