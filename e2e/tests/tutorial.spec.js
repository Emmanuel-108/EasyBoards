const { test, expect } = require("@playwright/test");

test.use({ storageState: { cookies: [], origins: [] } });

const titles = [
  "Review your boards",
  "Add, Drag & Drop images",
  "Organize a board",
  "Run a board",
  "Review your archived boards",
  "Analyze your boards' stats",
];

test.describe("tutorial slider", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/tutorial");
  });

  test("is public and shows six slides starting with the first", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Tutorial" })).toBeVisible();
    await expect(page.locator(".carousel-item")).toHaveCount(6);
    await expect(page.locator(".carousel-indicators button")).toHaveCount(6);
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[0]);
  });

  test("every slide has an image and a description", async ({ page }) => {
    const slides = page.locator(".carousel-item");
    for (let i = 0; i < titles.length; i++) {
      await expect(slides.nth(i).locator("h3")).toHaveText(titles[i]);
      await expect(slides.nth(i).locator("p")).not.toBeEmpty();
      await expect(slides.nth(i).locator("img")).toHaveAttribute("src", /tutorial\/\d-.+\.png/);
    }
  });

  test("the arrow buttons move between slides", async ({ page }) => {
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[1]);
    await page.getByRole("button", { name: "Previous" }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[0]);
  });

  test("the keyboard arrows work without clicking the slider first", async ({ page }) => {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[1]);
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[2]);
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[1]);
  });

  test("an indicator jumps straight to its slide", async ({ page }) => {
    await page.getByRole("button", { name: /Slide 6/ }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(titles[5]);
  });
});
