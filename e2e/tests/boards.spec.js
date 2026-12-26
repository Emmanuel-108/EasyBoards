const { test, expect } = require("@playwright/test");
const { unique, createImage, createBoard, addImage, boardImageNames, boardWithImages, addCsrfMeta } = require("../support/data");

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

async function dragWithMouse(page, source, target) {
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}

test.describe("images in the sidebar", () => {
  async function addFromSidebar(page, baseURL, name) {
    await page.goto("/boards");
    await page.getByRole("button", { name: "Add Image" }).click();
    await page.locator('#add-image-form input[name="image[url]"]').fill(`${baseURL}/${encodeURIComponent(name.replace(/\s/g, "-"))}.png`);
    await page.locator('#add-image-form input[name="image[name]"]').fill(name);
    await page.locator('input[type="submit"][value="+"]').click();
  }

  test("a member can add a new image", async ({ page }, testInfo) => {
    const name = unique("Added");
    await addFromSidebar(page, testInfo.project.use.baseURL, name);
    await expect(page.locator(".alert").first()).toContainText("Image added successfully.");
    await expect(page.locator(".draggable-image", { hasText: name })).toBeVisible();
  });

  test("a member can delete an existing image after confirming", async ({ page }, testInfo) => {
    const name = unique("Doomed");
    await addFromSidebar(page, testInfo.project.use.baseURL, name);
    const item = page.locator(".draggable-image", { hasText: name });
    await expect(item).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await item.locator("a[data-turbo-method='delete']").click();
    await expect(page.locator(".draggable-image", { hasText: name })).toHaveCount(0);
  });

  test("cancelling the confirmation keeps the image", async ({ page }, testInfo) => {
    const name = unique("Kept");
    await addFromSidebar(page, testInfo.project.use.baseURL, name);
    const item = page.locator(".draggable-image", { hasText: name });

    page.once("dialog", (dialog) => dialog.dismiss());
    await item.locator("a[data-turbo-method='delete']").click();
    await expect(item).toBeVisible();
  });
});

test.describe("dragging images onto boards", () => {
  test.beforeEach(async ({ context }) => {
    await addCsrfMeta(context);
  });

  test("a member can drag an existing image onto a board", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const extra = await createImage(page, baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    const card = page.locator(`.card-board[data-board-id="${board.id}"]`);
    const added = page.waitForResponse((r) => r.url().endsWith(`/boards/${board.id}/images`) && r.request().method() === "POST");
    await dragWithMouse(page, page.locator(".draggable-image", { hasText: extra.name }), card);
    expect((await added).status()).toBe(200);

    await expect.poll(async () => (await boardImageNames(page, board)).length).toBe(2);
    expect(await boardImageNames(page, board)).toEqual([cover.name, extra.name]);
  });

  test("a member cannot add the same image twice to one board", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    const card = page.locator(`.card-board[data-board-id="${board.id}"]`);
    const refused = page.waitForResponse((r) => r.url().endsWith(`/boards/${board.id}/images`) && r.request().method() === "POST");
    await dragWithMouse(page, page.locator(".draggable-image", { hasText: cover.name }), card);
    expect((await refused).status()).toBe(409);
    await expect(page.locator(".alert-warning")).toContainText(`"${cover.name}" is already in ${board.name}`);
    expect(await boardImageNames(page, board)).toEqual([cover.name]);
  });
});

test.describe("managing boards", () => {
  test.beforeEach(async ({ context }) => {
    await addCsrfMeta(context);
  });

  test("a member can update an existing board's name and description", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);
    const newName = unique("Renamed");

    await page.goto(`/boards/${board.id}/edit`);
    await page.getByLabel("Name").fill(newName);
    await page.getByLabel("Description").fill("Edited description");
    await page.getByRole("button", { name: /update board/i }).click();

    await expect(page).toHaveURL(new RegExp(`/boards/${board.id}$`));
    await expect(page.getByRole("heading", { name: `${newName} Board` })).toBeVisible();

    await page.goto("/boards");
    await expect(page.getByRole("link", { name: newName, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: board.name, exact: true })).toHaveCount(0);
    await page.goto(`/boards/${board.id}/edit`);
    await expect(page.getByLabel("Description")).toHaveValue("Edited description");
  });

  test("a member can delete a board after confirming and its images stay in the sidebar", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator(`.card-board[data-board-id="${board.id}"] .board-remove`).click();

    await expect(page.locator(`.card-board[data-board-id="${board.id}"]`)).toHaveCount(0);
    await expect(page.locator(".draggable-image", { hasText: cover.name })).toBeVisible();
  });

  test("cancelling the confirmation keeps the board", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.locator(`.card-board[data-board-id="${board.id}"] .board-remove`).click();
    await expect(page.locator(`.card-board[data-board-id="${board.id}"]`)).toBeVisible();
  });

  test("a member can re-order the images inside a board by dragging them", async ({ page }, testInfo) => {
    const { board, images } = await boardWithImages(page, testInfo.project.use.baseURL, 3);
    await page.goto(`/boards/${board.id}`);

    const items = page.locator(".reorder-item");
    const saved = page.waitForResponse((r) => r.url().endsWith("/images/reorder") && r.request().method() === "PATCH");
    await dragWithMouse(page, items.nth(2), items.nth(0));
    expect((await saved).ok()).toBe(true);
    await expect(items.first().locator("img")).toHaveAttribute("alt", images[2].name);

    await expect.poll(async () => boardImageNames(page, board)).toEqual([images[2].name, images[0].name, images[1].name]);
  });
});

test.describe("archiving boards", () => {
  test("a member can archive a board and later unarchive it", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator(`.card-board[data-board-id="${board.id}"] .board-archive`).click();
    await expect(page.locator(`.card-board[data-board-id="${board.id}"]`)).toHaveCount(0);

    await page.getByRole("link", { name: "Archive", exact: true }).click();
    await expect(page).toHaveURL(/\/boards\/archived/);
    const archived = page.locator(".card-board--archived", { hasText: board.name });
    await expect(archived).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await archived.locator(".board-unarchive").click();
    await expect(page).toHaveURL(/\/boards\/archived/);
    await expect(page.locator(".card-board--archived", { hasText: board.name })).toHaveCount(0);

    await page.goto("/boards");
    await expect(page.getByRole("link", { name: board.name, exact: true })).toBeVisible();
  });

  test("cancelling the archive confirmation keeps the board active", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/boards");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.locator(`.card-board[data-board-id="${board.id}"] .board-archive`).click();
    await expect(page.locator(`.card-board[data-board-id="${board.id}"]`)).toBeVisible();
  });
});

test.describe("board statistics", () => {
  test("a member can open the stats from the boards page and see each board's details", async ({ page }, testInfo) => {
    const { board } = await boardWithImages(page, testInfo.project.use.baseURL, 2);

    await page.goto("/boards");
    await page.getByRole("link", { name: "Stats" }).click();
    await expect(page).toHaveURL(/\/statistics/);
    await expect(page.getByRole("heading", { name: "Eve's Statistics" })).toBeVisible();
    for (const heading of ["No.", "Name", "# Images", "Creation Date", "Status"]) {
      await expect(page.getByRole("columnheader", { name: heading })).toBeVisible();
    }

    const row = page.locator("tbody tr", { hasText: board.name });
    await expect(row.locator("td").nth(2)).toHaveText("2");
    await expect(row.locator("td").nth(4)).toContainText("Active");
  });

  test("an active board opens from its name in the stats", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);

    await page.goto("/statistics");
    await page.getByRole("link", { name: board.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/boards/${board.id}$`));
    await expect(page.getByRole("heading", { name: `${board.name} Board` })).toBeVisible();
  });

  test("an archived board shows in the stats as plain text with no link", async ({ page }) => {
    await page.goto("/statistics");
    const row = page.locator("tbody tr", { hasText: "Old Board" });
    await expect(row).toBeVisible();
    await expect(row.locator("td").nth(4)).toContainText("Archived");
    await expect(row.getByRole("link")).toHaveCount(0);
  });

  test("a board that is archived loses its link in the stats", async ({ page }, testInfo) => {
    const cover = await createImage(page, testInfo.project.use.baseURL);
    const board = await createBoard(page, cover);
    await page.request.patch(`/boards/${board.id}/archive`, { maxRedirects: 0 });

    await page.goto("/statistics");
    const row = page.locator("tbody tr", { hasText: board.name });
    await expect(row.locator("td").nth(4)).toContainText("Archived");
    await expect(row.getByRole("link")).toHaveCount(0);
  });
});
