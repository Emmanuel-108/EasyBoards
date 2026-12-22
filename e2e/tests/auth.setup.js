const { test: setup, expect } = require("@playwright/test");
const { member } = require("../support/users");
const { login } = require("../support/login");

setup("log in once and save the session", async ({ page }) => {
  await login(page, member);
  await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
  await page.context().storageState({ path: ".auth/user.json" });
});
