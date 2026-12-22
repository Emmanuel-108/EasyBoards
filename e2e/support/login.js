const { expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

async function login(page, { email, password }) {
  await page.goto("/users/sign_in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function openSession(browser, user) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await login(page, user);
  await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
  return { context, page };
}

function seedIds() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".auth", "seed.json"), "utf8"));
}

module.exports = { login, openSession, seedIds };
