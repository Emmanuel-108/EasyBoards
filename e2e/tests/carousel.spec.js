const { test, expect } = require("@playwright/test");
const { boardWithImages, boardImageNames, addCsrfMeta, stubPictures } = require("../support/data");

test.describe("the board's image carousel", () => {
  let board;
  let images;

  test.beforeEach(async ({ page, context }, testInfo) => {
    await addCsrfMeta(context);
    await stubPictures(context);
    ({ board, images } = await boardWithImages(page, testInfo.project.use.baseURL, 3));
    await page.goto(`/boards/${board.id}`);
  });

  const modal = (page) => page.locator("#carouselModal");
  const activeSlide = (page) => page.locator("#carouselModal .carousel-item.active img");

  async function openCarousel(page, index = 0) {
    await page.locator(".board-image-trigger").nth(index).click();
    await expect(modal(page)).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.getElementById("carouselModal").contains(document.activeElement))).toBe(true);
  }

  test("a member can open the carousel on the image they click", async ({ page }) => {
    await openCarousel(page, 0);
    await expect(activeSlide(page)).toHaveAttribute("alt", images[0].name);
    await page.keyboard.press("Escape");
    await expect(modal(page)).toBeHidden();

    await openCarousel(page, 2);
    await expect(activeSlide(page)).toHaveAttribute("alt", images[2].name);
  });

  test("the previous and next buttons move through the images", async ({ page }) => {
    await openCarousel(page);
    await page.locator("#carouselModal .carousel-control-next").click();
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name);
    await page.locator("#carouselModal .carousel-control-next").click();
    await expect(activeSlide(page)).toHaveAttribute("alt", images[2].name);
    await page.locator("#carouselModal .carousel-control-prev").click();
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name);
  });

  test("the left and right arrow keys move through the images", async ({ page }) => {
    await openCarousel(page);
    await page.keyboard.press("ArrowRight");
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name);
    await page.keyboard.press("ArrowRight");
    await expect(activeSlide(page)).toHaveAttribute("alt", images[2].name);
    await page.keyboard.press("ArrowLeft");
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name);
  });

  test("the auto-play button starts the slideshow at the member's display rate and stops it again", async ({ page }) => {
    await openCarousel(page);
    await page.locator(".autoplay-btn").click();
    await expect(page.locator(".autoplay-btn")).toHaveClass(/active/);
    await expect(page.locator(".autoplay-btn i")).toHaveClass(/fa-pause/);
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name, { timeout: 7000 });

    await page.locator(".autoplay-btn").click();
    await expect(page.locator(".autoplay-btn")).not.toHaveClass(/active/);
    await expect(page.locator(".autoplay-btn i")).toHaveClass(/fa-play/);
    const stoppedOn = await activeSlide(page).getAttribute("alt");
    await page.waitForTimeout(3600);
    await expect(activeSlide(page)).toHaveAttribute("alt", stoppedOn);
  });

  test("the space key starts the auto-play and stops it", async ({ page }) => {
    await openCarousel(page);
    await page.keyboard.press("Space");
    await expect(page.locator(".autoplay-btn")).toHaveClass(/active/);
    await expect(activeSlide(page)).toHaveAttribute("alt", images[1].name, { timeout: 7000 });

    await page.keyboard.press("Space");
    await expect(page.locator(".autoplay-btn")).not.toHaveClass(/active/);
  });

  test("the auto-play can be started with the button and stopped with the space key, and the other way round", async ({ page }) => {
    await openCarousel(page);
    await page.locator(".autoplay-btn").click();
    await expect(page.locator(".autoplay-btn")).toHaveClass(/active/);
    await page.keyboard.press("Space");
    await expect(page.locator(".autoplay-btn")).not.toHaveClass(/active/);

    await page.keyboard.press("Space");
    await expect(page.locator(".autoplay-btn")).toHaveClass(/active/);
    await page.locator(".autoplay-btn").click();
    await expect(page.locator(".autoplay-btn")).not.toHaveClass(/active/);
  });

  test("closing the carousel stops the auto-play", async ({ page }) => {
    await openCarousel(page);
    await page.keyboard.press("Space");
    await expect(page.locator(".autoplay-btn")).toHaveClass(/active/);
    await page.keyboard.press("Escape");
    await expect(modal(page)).toBeHidden();
    await expect(page.locator(".autoplay-btn")).not.toHaveClass(/active/);
  });

  test("the full screen button enters and leaves full screen", async ({ page }) => {
    await openCarousel(page);
    await page.locator(".fullscreen-btn").click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(page.locator(".fullscreen-btn i")).toHaveClass(/fa-compress/);

    await page.locator(".fullscreen-btn").click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await expect(page.locator(".fullscreen-btn i")).toHaveClass(/fa-expand/);
  });

  test("the E key enters and leaves full screen", async ({ page }) => {
    await openCarousel(page);
    await page.keyboard.press("e");
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await page.keyboard.press("e");
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  });

  test("a member can remove the image on display from the board", async ({ page }) => {
    await openCarousel(page, 1);
    await page.locator("#carouselModal .carousel-side-btn--danger").click();

    await expect(page.locator("#carouselModal .carousel-item")).toHaveCount(2);
    await expect(page.locator(".reorder-item")).toHaveCount(2);
    await expect(page.locator(".reorder-item img[alt='" + images[1].name + "']")).toHaveCount(0);

    await page.reload();
    expect(await boardImageNames(page, board)).toEqual([images[0].name, images[2].name]);
  });

  test("removing the last image closes the carousel and shows the empty board", async ({ page }) => {
    for (let i = 0; i < 3; i++) {
      await openCarousel(page, 0);
      await page.locator("#carouselModal .carousel-side-btn--danger").click();
      if (i < 2) {
        await page.keyboard.press("Escape");
        await expect(modal(page)).toBeHidden();
      }
    }
    await expect(modal(page)).toBeHidden();
    await expect(page.getByText("No images added to this board yet.")).toBeVisible();
  });

  test("the move buttons reorder the image on display and the board view updates at once", async ({ page }) => {
    await openCarousel(page, 0);
    await page.locator("#carouselModal .carousel-side-btn[title='Move to next position']").click();

    const names = () => page.locator(".reorder-item img").evaluateAll((nodes) => nodes.map((n) => n.alt));
    expect(await names()).toEqual([images[1].name, images[0].name, images[2].name]);

    await page.locator("#carouselModal .carousel-side-btn[title='Move to previous position']").click();
    expect(await names()).toEqual([images[0].name, images[1].name, images[2].name]);
  });

  test("a new order made in the carousel is saved", async ({ page }) => {
    await openCarousel(page, 0);
    const saved = page.waitForResponse((r) => r.url().endsWith("/images/reorder") && r.request().method() === "PATCH");
    await page.locator("#carouselModal .carousel-side-btn[title='Move to next position']").click();
    expect((await saved).ok()).toBe(true);

    expect(await boardImageNames(page, board)).toEqual([images[1].name, images[0].name, images[2].name]);
  });

  test("the x button closes the carousel", async ({ page }) => {
    await openCarousel(page);
    await page.locator("#carouselModal .btn-close").click();
    await expect(modal(page)).toBeHidden();
    await expect(page.locator(".board-images-grid")).toBeVisible();
  });

  test("the escape key closes the carousel", async ({ page }) => {
    await openCarousel(page);
    await page.keyboard.press("Escape");
    await expect(modal(page)).toBeHidden();
  });
});
