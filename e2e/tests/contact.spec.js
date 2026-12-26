const { test, expect } = require("@playwright/test");
const { member } = require("../support/users");

test.describe("Contact Us", () => {
  test("is reached from the navbar", async ({ page }) => {
    await page.goto("/boards");
    await page.getByRole("link", { name: "Contact Us" }).click();
    await expect(page).toHaveURL(/\/contacts\/new/);
    await expect(page.getByRole("heading", { name: "Contact Us" })).toBeVisible();
  });

  test("sets the full name and email address of the signed in member by default and they can't be edited", async ({ page }) => {
    await page.goto("/contacts/new");
    await expect(page.getByLabel("Full Name")).toHaveValue("Eve Tester");
    await expect(page.getByLabel("Email Address")).toHaveValue(member.email);
    await expect(page.getByLabel("Full Name")).toHaveJSProperty("readOnly", true);
    await expect(page.getByLabel("Email Address")).toHaveJSProperty("readOnly", true);
  });

  test("validates presence of the message", async ({ page }) => {
    await page.goto("/contacts/new");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("can't be blank")).toBeVisible();
  });

  test("a message with less than 40 characters can't be sent", async ({ page }) => {
    await page.goto("/contacts/new");
    await page.getByLabel("Write Message").fill("m".repeat(39));
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("must be at least 40 characters long")).toBeVisible();
  });

  test("a member can send a message and is returned to the boards with a confirmation", async ({ page }) => {
    await page.goto("/contacts/new");
    await page.getByLabel("Write Message").fill("m".repeat(40));
    await page.getByRole("button", { name: "Send" }).click();

    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.locator(".alert").first()).toContainText("successfully sent");
  });
});
