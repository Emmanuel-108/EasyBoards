const { test, expect } = require("@playwright/test");
const { createMember } = require("../support/accounts");
const { login } = require("../support/login");

test.use({ storageState: { cookies: [], origins: [] } });

const redPixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64"
);
const bluePixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==",
  "base64"
);

const photo = (name, buffer) => ({ name, mimeType: "image/png", buffer });

test.describe("My Profile", () => {
  let member;

  test.beforeEach(async ({ browser }) => {
    member = await createMember(browser, { firstName: "Prof" });
    await member.page.locator("#navbarDropdown").click();
    await member.page.getByRole("link", { name: "My Profile" }).click();
    await expect(member.page.getByRole("heading", { name: "My Profile" })).toBeVisible();
  });

  test.afterEach(async () => {
    await member.context.close();
  });

  test("shows the member's current first name, last name and email", async () => {
    const { page, email } = member;
    await expect(page.getByLabel("First name")).toHaveValue("Prof");
    await expect(page.getByLabel("Last name")).toHaveValue("Member");
    await expect(page.getByLabel("Email")).toHaveValue(email);
  });

  test("a member can update the first name, last name and email and log in with the new email", async ({ browser }) => {
    const { page, password } = member;
    const newEmail = `renamed${Date.now()}${Math.floor(Math.random() * 100000)}@example.com`;
    await page.getByLabel("First name").fill("Renamed");
    await page.getByLabel("Last name").fill("Person");
    await page.getByLabel("Email").fill(newEmail);
    await page.getByRole("button", { name: "Update" }).click();

    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.locator(".alert")).toContainText("Profile successfully updated");
    await expect(page.getByRole("heading", { name: "Renamed's Boards" })).toBeVisible();

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "My Profile" }).click();
    await expect(page.getByLabel("First name")).toHaveValue("Renamed");
    await expect(page.getByLabel("Last name")).toHaveValue("Person");
    await expect(page.getByLabel("Email")).toHaveValue(newEmail);

    const fresh = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const freshPage = await fresh.newPage();
    await login(freshPage, { email: newEmail, password });
    await expect(freshPage.getByRole("link", { name: "My Boards" })).toBeVisible();
    await fresh.close();
  });

  test("a member can upload a photo and it shows as their avatar everywhere", async () => {
    const { page } = member;
    const avatar = page.locator("img.avatar-profile");
    const before = await avatar.getAttribute("src");

    await page.locator("input[type=file]").setInputFiles(photo("red.png", redPixel));
    await expect(avatar).not.toHaveAttribute("src", before);
    await expect(avatar).toHaveAttribute("src", /^data:image\/png/);

    await page.getByRole("button", { name: "Update" }).click();
    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.locator("#navbarDropdown img")).toHaveAttribute("src", /active_storage/);

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "My Profile" }).click();
    await expect(page.locator("img.avatar-profile")).toHaveAttribute("src", /active_storage/);
  });

  test("a member can change an existing photo for another one", async () => {
    const { page } = member;
    await page.locator("input[type=file]").setInputFiles(photo("red.png", redPixel));
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page).toHaveURL(/\/boards$/);
    const first = await page.locator("#navbarDropdown img").getAttribute("src");

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "My Profile" }).click();
    await page.locator("input[type=file]").setInputFiles(photo("blue.png", bluePixel));
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page).toHaveURL(/\/boards$/);

    const second = await page.locator("#navbarDropdown img").getAttribute("src");
    expect(second).toMatch(/active_storage/);
    expect(second).not.toBe(first);
  });

  test("leaving without choosing a file keeps the current photo", async () => {
    const { page } = member;
    await page.locator("input[type=file]").setInputFiles(photo("red.png", redPixel));
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page).toHaveURL(/\/boards$/);
    const kept = await page.locator("#navbarDropdown img").getAttribute("src");

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "My Profile" }).click();
    await page.getByLabel("First name").fill("Still");
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.locator("#navbarDropdown img")).toHaveAttribute("src", kept);
  });
});
