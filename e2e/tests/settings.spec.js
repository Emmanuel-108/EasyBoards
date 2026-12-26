const { test, expect } = require("@playwright/test");
const { createMember } = require("../support/accounts");
const { login } = require("../support/login");
const { boardWithImages, stubPictures } = require("../support/data");

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Settings", () => {
  let member;

  test.beforeEach(async ({ browser }) => {
    member = await createMember(browser, { firstName: "Setty" });
  });

  test.afterEach(async () => {
    await member.context.close();
  });

  const bodyClass = (page) => page.locator("body");

  test("choosing a background color changes the page at once without saving it", async () => {
    const { page } = member;
    await expect(bodyClass(page)).toHaveClass(/app-background-white/);
    await page.goto("/settings");
    await page.locator("label.settings-toggle-option", { hasText: "Dark" }).click();
    await expect(bodyClass(page)).toHaveClass(/app-background-lightgray/);
    await expect(bodyClass(page)).not.toHaveClass(/app-background-white/);

    await page.goto("/boards");
    await expect(bodyClass(page)).toHaveClass(/app-background-white/);
    await page.goto("/settings");
    await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  });

  test("the background color is kept once it is applied, including in a new session", async ({ browser }) => {
    const { page } = member;
    await page.goto("/settings");
    await page.locator("label.settings-toggle-option", { hasText: "Dark" }).click();
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.locator(".alert")).toContainText("Settings applied");
    await expect(bodyClass(page)).toHaveClass(/app-background-lightgray/);

    await page.reload();
    await expect(bodyClass(page)).toHaveClass(/app-background-lightgray/);

    const fresh = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const freshPage = await fresh.newPage();
    await login(freshPage, { email: member.email, password: member.password });
    await expect(bodyClass(freshPage)).toHaveClass(/app-background-lightgray/);
    await fresh.close();

    await page.goto("/settings");
    await page.locator("label.settings-toggle-option", { hasText: "Light" }).click();
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(bodyClass(page)).toHaveClass(/app-background-white/);
  });

  for (const seconds of [3, 5, 10]) {
    test(`the ${seconds}s image display rate is saved and used by the carousel`, async ({ browser }, testInfo) => {
      const { page, context } = member;
      await stubPictures(context);
      const { board } = await boardWithImages(page, testInfo.project.use.baseURL, 2);

      await page.goto("/settings");
      await page.locator("label.settings-square", { hasText: `${seconds}s` }).click();
      await page.getByRole("button", { name: "Apply" }).click();
      await expect(page).toHaveURL(/\/boards$/);

      await page.goto("/settings");
      await expect(page.getByRole("radio", { name: `${seconds}s` })).toBeChecked();

      await page.goto(`/boards/${board.id}`);
      await expect(page.locator("#carouselModalInner")).toHaveAttribute("data-bs-interval", String(seconds * 1000));
    });
  }

  test("the default display rate is 3 seconds", async () => {
    const { page } = member;
    await page.goto("/settings");
    await expect(page.getByRole("radio", { name: "3s" })).toBeChecked();
  });
});
