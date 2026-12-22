const { test, expect } = require("@playwright/test");
const { member, noAgreements } = require("../support/users");
const { login } = require("../support/login");

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("authentication", () => {
  test("a visitor is sent to the login page from a protected page", async ({ page }) => {
    await page.goto("/boards");
    await expect(page).toHaveURL(/\/users\/sign_in/);
  });

  test("a member can log in and reach their boards", async ({ page }) => {
    await login(page, member);
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
    await page.goto("/boards");
    await expect(page.getByRole("heading", { name: `${member.firstName}'s Boards` })).toBeVisible();
  });

  test("a wrong password is rejected with a message", async ({ page }) => {
    await login(page, { email: member.email, password: "wrong-password" });
    await expect(page.locator(".alert")).toContainText(/invalid/i);
    await expect(page.getByRole("link", { name: "My Boards" })).toHaveCount(0);
  });

  test("a user who hasn't accepted the agreements is held at the agreements page", async ({ page }) => {
    await login(page, noAgreements);
    await expect(page).toHaveURL(/\/agreements/);
    await expect(page.locator(".alert")).toContainText(/accept the Terms/i);
    await page.goto("/boards");
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("a member can log out", async ({ page }) => {
    await login(page, member);
    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await page.goto("/boards");
    await expect(page).toHaveURL(/\/users\/sign_in/);
  });
});
