const { test, expect } = require("@playwright/test");

const pages = ["/tutorial", "/boards", "/boards/archived", "/statistics", "/settings", "/contacts/new"];

const expectedCardColumns = { desktop: 3, ipad: 2, iphone: 1 };

test.describe("responsive layout", () => {
  for (const path of pages) {
    test(`${path} has no horizontal scrolling`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(() => {
        const main = document.querySelector("main");
        return {
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          main: main.scrollWidth - main.clientWidth,
        };
      });
      expect(overflow.page).toBeLessThanOrEqual(1);
      expect(overflow.main).toBeLessThanOrEqual(1);
    });
  }

  test("the boards grid uses the expected number of columns", async ({ page }, testInfo) => {
    await page.goto("/boards");
    const columns = await page.locator(".boards-cards").evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length
    );
    expect(columns).toBe(expectedCardColumns[testInfo.project.name]);
  });

  test("the navbar collapses into a menu only on phones", async ({ page }, testInfo) => {
    await page.goto("/boards");
    const toggler = page.locator(".navbar-toggler");
    const link = page.getByRole("link", { name: "Contact Us" });
    if (testInfo.project.name === "iphone") {
      await expect(toggler).toBeVisible();
      await expect(link).toBeHidden();
      await toggler.click();
      await expect(link).toBeVisible();
    } else {
      await expect(toggler).toBeHidden();
      await expect(link).toBeVisible();
    }
  });

  test("the footer copyright is at most two lines and stays inside the footer", async ({ page }) => {
    await page.goto("/boards");
    const metrics = await page.locator(".footer-copyright").evaluate((el) => {
      const style = getComputedStyle(el);
      const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
      const content = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return { lines: Math.round(content / lineHeight), overflow: el.scrollWidth - el.clientWidth };
    });
    expect(metrics.lines).toBeLessThanOrEqual(2);
    expect(metrics.overflow).toBeLessThanOrEqual(1);
  });
});
