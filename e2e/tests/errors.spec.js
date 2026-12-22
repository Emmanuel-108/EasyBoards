const { test, expect } = require("@playwright/test");
const { broken, legacy } = require("../support/users");
const { openSession, seedIds } = require("../support/login");

test.describe("error pages", () => {
  test.describe("as a visitor", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("an unknown page is a themed 404, not a login redirect", async ({ page }) => {
      const response = await page.goto("/no/such/page");
      expect(response.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
    });

    test("a JSON request gets a JSON 404", async ({ request }) => {
      const response = await request.get("/no/such/page", { headers: { Accept: "application/json" } });
      expect(response.status()).toBe(404);
      expect(await response.json()).toMatchObject({ status: 404, error: "Page not found" });
    });
  });

  test("a board that doesn't exist is a 404 with a way back to the member's boards", async ({ page }) => {
    const response = await page.goto("/boards/0");
    expect(response.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await page.getByRole("link", { name: "Back to my boards" }).click();
    await expect(page).toHaveURL(/\/boards$/);
  });

  test.describe("a change the server rejects", () => {
    test("is a themed 422 page when archiving a board that is no longer valid", async ({ browser }) => {
      const { context, page } = await openSession(browser, legacy);
      await page.goto("/boards");
      page.once("dialog", (dialog) => dialog.accept());

      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/archive") && r.request().method() === "POST"),
        page.locator(".board-archive").click(),
      ]);

      expect(response.status()).toBe(422);
      await expect(page.getByRole("heading", { name: "Couldn't process that" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to my boards" })).toBeVisible();
      await context.close();
    });

    test("is a JSON 422 for a JSON request", async ({ browser }) => {
      const { legacy: board } = seedIds();
      const { context, page } = await openSession(browser, legacy);

      const response = await page.request.patch(`/boards/${board.boardId}/archive`, {
        headers: { Accept: "application/json" },
      });

      expect(response.status()).toBe(422);
      expect(await response.json()).toMatchObject({ status: 422, error: "Couldn't process that" });
      await context.close();
    });

    test("leaves the board unchanged", async ({ browser }) => {
      const { legacy: board } = seedIds();
      const { context, page } = await openSession(browser, legacy);

      await page.request.patch(`/boards/${board.boardId}/archive`);

      await page.goto("/boards");
      await expect(page.getByRole("link", { name: "Legacy Board" })).toBeVisible();
      await page.goto("/boards/archived");
      await expect(page.getByText("Legacy Board")).toHaveCount(0);
      await context.close();
    });
  });

  test.describe("an unexpected failure", () => {
    test("is a themed 500 page with a way to retry and a way back", async ({ browser }) => {
      const { context, page } = await openSession(browser, broken);

      const response = await page.goto("/boards");

      expect(response.status()).toBe(500);
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Try again" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to my boards" })).toBeVisible();
      await context.close();
    });

    test("doesn't take the rest of the app down", async ({ browser }) => {
      const { context, page } = await openSession(browser, broken);

      expect((await page.goto("/boards")).status()).toBe(500);
      expect((await page.goto("/tutorial")).status()).toBe(200);
      expect((await page.goto("/contacts/new")).status()).toBe(200);
      await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
      await context.close();
    });

    test("is not shown to other members", async ({ page }) => {
      expect((await page.goto("/boards")).status()).toBe(200);
      await expect(page.getByRole("link", { name: "Sunrise" })).toBeVisible();
    });
  });
});
