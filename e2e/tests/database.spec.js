const { test, expect } = require("@playwright/test");
const { member } = require("../support/users");
const { openSession } = require("../support/login");

let counter = 0;

function unique(label) {
  counter += 1;
  return `${label} ${Date.now()}-${counter}-${Math.floor(Math.random() * 1e6)}`;
}

async function createImage(page, baseURL, label = "Db image") {
  const name = unique(label);
  const response = await page.request.post("/images", {
    form: { "image[url]": `${baseURL}/${encodeURIComponent(name.replace(/\s/g, "-"))}.png`, "image[name]": name },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  await page.goto("/boards");
  const id = await page.locator(".draggable-image", { hasText: name }).getAttribute("data-image-id");
  return { id: Number(id), name };
}

async function createBoard(page, cover, { name = unique("Db board"), description = "Created for a database scenario" } = {}) {
  const response = await page.request.post("/boards", {
    form: { "board[name]": name, "board[description]": description, cover_image_id: String(cover.id) },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  await page.goto("/boards");
  const href = await page.getByRole("link", { name, exact: true }).first().getAttribute("href");
  return { id: Number(href.split("/").pop()), name, description };
}

async function addImage(page, board, image) {
  const response = await page.request.post(`/boards/${board.id}/images`, { data: { image_id: image.id } });
  expect(response.ok()).toBe(true);
}

async function boardImageIds(page, board) {
  await page.goto(`/boards/${board.id}`);
  return page.locator(".board-image-trigger").evaluateAll((nodes) => nodes.map((n) => n.closest("[data-image-id]")?.dataset.imageId).filter(Boolean).map(Number));
}

async function boardImageNames(page, board) {
  await page.goto(`/boards/${board.id}`);
  return page.locator(".board-image-trigger").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("alt")));
}

test.describe("database scenarios", () => {
  test("a board and its images are still there for a brand new session", async ({ page, browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const board = await createBoard(page, cover);

    const { context, page: fresh } = await openSession(browser, member);
    await fresh.goto(`/boards/${board.id}`);
    await expect(fresh.getByRole("heading", { name: `${board.name} Board` })).toBeVisible();
    await expect(fresh.locator(".board-image-trigger")).toHaveCount(1);
    await context.close();
  });

  test("deleting a board keeps its images and every other board", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const shared = await createImage(page, baseURL);
    const doomed = await createBoard(page, shared);
    const survivor = await createBoard(page, shared);

    const response = await page.request.delete(`/boards/${doomed.id}`, { maxRedirects: 0 });
    expect(response.status()).toBe(303);

    expect((await page.request.get(`/boards/${doomed.id}`)).status()).toBe(404);
    expect(await boardImageIds(page, survivor)).toEqual([shared.id]);
    await page.goto("/boards");
    await expect(page.locator(".draggable-image", { hasText: shared.name })).toBeVisible();
    await expect(page.getByRole("link", { name: doomed.name, exact: true })).toHaveCount(0);
  });

  test("deleting an image removes it from every board that used it", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const keep = await createImage(page, baseURL);
    const drop = await createImage(page, baseURL);
    const first = await createBoard(page, keep);
    const second = await createBoard(page, keep);
    await addImage(page, first, drop);
    await addImage(page, second, drop);

    const response = await page.request.delete(`/images/${drop.id}`, { maxRedirects: 0 });
    expect(response.status()).toBe(303);

    expect(await boardImageIds(page, first)).toEqual([keep.id]);
    expect(await boardImageIds(page, second)).toEqual([keep.id]);
  });

  test("the same image can be on several boards and removing it from one leaves the others", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const extra = await createImage(page, baseURL);
    const first = await createBoard(page, cover);
    const second = await createBoard(page, cover);
    await addImage(page, first, extra);
    await addImage(page, second, extra);

    const response = await page.request.delete(`/boards/${first.id}/images/${extra.id}`);
    expect(response.ok()).toBe(true);

    expect(await boardImageIds(page, first)).toEqual([cover.id]);
    expect(await boardImageIds(page, second)).toEqual([cover.id, extra.id]);
  });

  test("adding the same image to a board twice is refused and stores it once", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const board = await createBoard(page, cover);

    const response = await page.request.post(`/boards/${board.id}/images`, { data: { image_id: cover.id } });
    expect(response.status()).toBe(409);
    expect(await boardImageIds(page, board)).toEqual([cover.id]);
  });

  test("a new order is stored and survives a fresh session", async ({ page, browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const one = await createImage(page, baseURL, "One");
    const two = await createImage(page, baseURL, "Two");
    const three = await createImage(page, baseURL, "Three");
    const board = await createBoard(page, one);
    await addImage(page, board, two);
    await addImage(page, board, three);
    expect(await boardImageIds(page, board)).toEqual([one.id, two.id, three.id]);

    const reorder = await page.request.patch(`/boards/${board.id}/images/reorder`, { data: { image_ids: [three.id, one.id, two.id] } });
    expect(reorder.ok()).toBe(true);

    const { context, page: fresh } = await openSession(browser, member);
    expect(await boardImageNames(fresh, board)).toEqual([three.name, one.name, two.name]);
    await context.close();
  });

  test("the first image after reordering becomes the board's cover", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const one = await createImage(page, baseURL);
    const two = await createImage(page, baseURL);
    const board = await createBoard(page, one);
    await addImage(page, board, two);

    await page.request.patch(`/boards/${board.id}/images/reorder`, { data: { image_ids: [two.id, one.id] } });

    await page.goto("/boards");
    const card = page.locator("[style*='background-image']", { has: page.getByRole("link", { name: board.name, exact: true }) }).first();
    await expect(card).toHaveAttribute("style", new RegExp(encodeURIComponent(two.name.replace(/\s/g, "-"))));
  });

  test("reordering ignores ids that are not on the board and keeps the order of the known ones", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const one = await createImage(page, baseURL);
    const two = await createImage(page, baseURL);
    const board = await createBoard(page, one);
    await addImage(page, board, two);

    const response = await page.request.patch(`/boards/${board.id}/images/reorder`, { data: { image_ids: [999999999, two.id, one.id] } });
    expect(response.ok()).toBe(true);
    expect(await boardImageIds(page, board)).toEqual([two.id, one.id]);
  });

  test("a reorder request without ids is a 400 and the order is untouched", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const one = await createImage(page, baseURL);
    const two = await createImage(page, baseURL);
    const board = await createBoard(page, one);
    await addImage(page, board, two);

    const response = await page.request.patch(`/boards/${board.id}/images/reorder`, { data: {} });
    expect(response.status()).toBe(400);
    expect(await boardImageIds(page, board)).toEqual([one.id, two.id]);
  });

  test("archiving and restoring a board is stored", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const board = await createBoard(page, cover);

    await page.request.patch(`/boards/${board.id}/archive`, { maxRedirects: 0 });
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: board.name, exact: true })).toHaveCount(0);
    await page.goto("/boards/archived");
    await expect(page.getByText(board.name, { exact: true })).toBeVisible();

    await page.request.patch(`/boards/${board.id}/unarchive`, { maxRedirects: 0 });
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: board.name, exact: true })).toBeVisible();
  });

  test("special characters, quotes, emoji and SQL looking text are stored and shown unchanged", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const samples = [
      `Ñandú café 日本語 ${Date.now()}`,
      `Sunset 🌅🔥 ${Date.now()}`,
      `O'Brien "quoted" ${Date.now()}`,
      `Robert'); DROP TABLE boards;-- ${Date.now()}`,
    ];
    for (const name of samples) {
      const board = await createBoard(page, cover, { name, description: `Description of ${name}` });
      await page.goto(`/boards/${board.id}`);
      await expect(page.getByRole("heading", { name: `${name} Board` })).toBeVisible();
    }
    await page.goto("/boards");
    for (const name of samples) {
      await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
    }
  });

  test("markup in a board name is shown as text and never runs", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const name = `<b id="injected">bold</b> ${Date.now()}`;
    let dialogs = 0;
    page.on("dialog", async (dialog) => {
      dialogs += 1;
      await dialog.dismiss();
    });
    const board = await createBoard(page, cover, { name, description: "<script>alert(1)</script>" });

    await page.goto(`/boards/${board.id}`);
    await expect(page.locator("#injected")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: `${name} Board` })).toBeVisible();
    expect(dialogs).toBe(0);
  });

  test("a long description is stored whole", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const cover = await createImage(page, baseURL);
    const description = `${"word ".repeat(1500)}END-MARK`;
    const board = await createBoard(page, cover, { description });

    await page.goto(`/boards/${board.id}/edit`);
    expect(await page.getByLabel("Description").inputValue()).toBe(description);
  });

  test("ids that are not in the database are a 404, never a 500", async ({ page }) => {
    const ids = ["0", "-1", "abc", "99999999999", "9223372036854775807", "x%20OR%201=1"];
    for (const id of ids) {
      for (const path of [`/boards/${id}`, `/boards/${id}/edit`]) {
        const response = await page.request.get(path);
        expect(response.status(), path).toBe(404);
      }
      const destroy = await page.request.delete(`/images/${id}`, { maxRedirects: 0 });
      expect(destroy.status(), `DELETE /images/${id}`).toBe(404);
    }
  });

  test("hostile sort parameters fall back to the default order", async ({ page }) => {
    const sorts = ["name; DROP TABLE boards", "nonexistent", "boards.id", "(select 1)", ""];
    for (const sort of sorts) {
      const response = await page.request.get(`/statistics?sort=${encodeURIComponent(sort)}&direction=${encodeURIComponent("desc; --")}`);
      expect(response.status(), sort).toBe(200);
    }
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: "Sunrise" })).toBeVisible();
  });

  test("the statistics image count follows the images stored for a board", async ({ page }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const one = await createImage(page, baseURL);
    const two = await createImage(page, baseURL);
    const board = await createBoard(page, one);
    const row = () => page.locator("tbody tr", { hasText: board.name });

    await page.goto("/statistics");
    await expect(row().locator("td").nth(2)).toHaveText("1");

    await addImage(page, board, two);
    await page.goto("/statistics");
    await expect(row().locator("td").nth(2)).toHaveText("2");

    await page.request.delete(`/boards/${board.id}/images/${two.id}`);
    await page.goto("/statistics");
    await expect(row().locator("td").nth(2)).toHaveText("1");

    await page.request.delete(`/boards/${board.id}`, { maxRedirects: 0 });
    await page.goto("/statistics");
    await expect(row()).toHaveCount(0);
  });
});
