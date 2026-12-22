const { test, expect } = require("@playwright/test");

test.describe("boards", () => {
  test("the boards page lists the member's boards, not archived ones", async ({ page }) => {
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: "Sunrise" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Old Board" })).toHaveCount(0);
  });

  test("the archive lists archived boards", async ({ page }) => {
    await page.goto("/boards/archived");
    await expect(page.getByText("Old Board")).toBeVisible();
  });

  test("a board can be created with an existing image as its cover", async ({ page }) => {
    const name = `Board ${Date.now()}`;
    await page.goto("/boards/new");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Description").fill("Created by Playwright");
    await page.locator("#cover_image_id").selectOption({ label: "Sunrise image" });
    await page.getByRole("button", { name: /create board/i }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
  });

  test("a board without a description or cover is not saved", async ({ page }) => {
    await page.goto("/boards/new");
    await page.getByLabel("Name").fill(`Incomplete ${Date.now()}`);
    await page.getByRole("button", { name: /create board/i }).click();
    await expect(page.getByText("A cover image is required")).toBeVisible();
  });

  test("a board's images open as a slideshow", async ({ page }) => {
    await page.goto("/boards");
    await page.getByRole("link", { name: "Sunrise" }).click();
    await expect(page.getByRole("heading", { name: "Sunrise Board" })).toBeVisible();
    await page.locator(".board-image-trigger").first().click();
    await expect(page.locator("#carouselModal")).toBeVisible();
    await expect(page.locator("#carouselModal .carousel-item.active")).toHaveCount(1);
  });
});
