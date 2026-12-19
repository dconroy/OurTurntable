import { expect, test } from "@playwright/test";
import { createConfirmedUser } from "./helpers";

test("signed-in member can create a household, add a record and find a song", async ({
  page,
}) => {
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
  await page
    .getByLabel("Tracks, one per line. Example: A1 Harbor Lights 3:45")
    .fill("A1 Harbor Lights 3:45\nB2 Foghorn");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Night Ferry" })).toBeVisible();

  await page.getByRole("link", { name: "Library" }).first().click();
  await page.getByPlaceholder("Artist, album or song").fill("foghorn");
  await expect(page.getByRole("link", { name: /Night Ferry/ }).first()).toBeVisible();
  await expect(page.getByText("Drawer 3").first()).toBeVisible();

  const record = page.getByRole("link", { name: /Night Ferry/ }).first();
  await expect(record.locator(".jacket-print")).toBeVisible();
  await page.getByRole("button", { name: /list/i }).click();
  await expect(record).toBeVisible();
  await expect(page).toHaveURL(/view=list/);
  await page.route("**/api/v1/households/*/library?*", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    for (const album of data.albums) album.artworkRef = "/test-album.svg";
    await route.fulfill({ response, json: data });
  });
  await page.route("**/test-album.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="48"/></svg>',
    }),
  );
  await page.reload();
  await expect(record.locator("img")).toHaveJSProperty("naturalWidth", 100);
  await page.unroute("**/test-album.svg");
  await page.route("**/test-album.svg", (route) => route.fulfill({ status: 404 }));
  await page.reload();
  await expect(record.locator(".jacket-print")).toBeVisible();

  // A 50-row API response includes two lookahead rows for the 48-card grid.
  await page.route("**/api/v1/households/*/library?*", async (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get("cursor"));
    const albums = Array.from({ length: 56 }, (_, i) => ({
      id: `album-${i + 1}`, title: `Night Ferry No. ${i + 1}`, artistCredit: "The Buoys",
      artistKind: "credited", artworkRef: null, copyCount: 1,
    }));
    await route.fulfill({ json: { albums: albums.slice(offset, offset + 50), albumCount: 56, copyCount: 56 } });
  });
  await page.getByPlaceholder("Artist, album or song").clear();
  const titles = page.getByRole("link", { name: /Night Ferry No\./ });
  await expect(titles).toHaveCount(48);
  await page.getByRole("button", { name: /Next/ }).click();
  await expect(titles).toHaveCount(8);
  await expect(titles.first()).toContainText("No. 49");
  await expect(titles.last()).toContainText("No. 56");
  await expect(page.getByRole("button", { name: /Next/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Previous/ }).click();
  await expect(titles.last()).toContainText("No. 48");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflow).toBe(true);
  await page.goto("/households");
  const shelf = page.getByRole("button", { name: /E2E shelf.*1 album/i });
  await expect(shelf).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shelf.click();
  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();
});

test("sign-in and library routes do not overflow", async ({ page }) => {
  await page.goto("/sign-in");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflow).toBe(true);
});
