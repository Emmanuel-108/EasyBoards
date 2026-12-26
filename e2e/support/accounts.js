const { expect } = require("@playwright/test");

async function createMember(browser, { firstName = "Fresh", password = "password123" } = {}) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const email = `member${Date.now()}${Math.floor(Math.random() * 100000)}@example.com`;

  await page.goto("/users/sign_up");
  await page.locator("#user_first_name").fill(firstName);
  await page.locator("#user_last_name").fill("Member");
  await page.locator("#user_date_of_birth_3i").selectOption("1");
  await page.locator("#user_date_of_birth_2i").selectOption("1");
  await page.locator("#user_date_of_birth_1i").selectOption("1990");
  await page.locator("#user_gender").selectOption("Other");
  await page.locator("#user_email").fill(email);
  await page.locator("#user_password").fill(password);
  await page.locator("#user_password_confirmation").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/agreements/);

  for (const label of ["I Agree with Terms and Conditions of Use", "I have read the Privacy Statement"]) {
    const toggle = page.getByRole("button", { name: label });
    await expect(async () => {
      if ((await toggle.getAttribute("aria-pressed")) !== "true") await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
  }
  await page.getByRole("button", { name: "Save Selections" }).click();
  await expect(page).toHaveURL(/\/boards$/);

  return { context, page, email, password, firstName };
}

module.exports = { createMember };
