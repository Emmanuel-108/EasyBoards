const { test, expect } = require("@playwright/test");
const { member, other } = require("../support/users");
const { openSession, seedIds } = require("../support/login");

const visitor = { cookies: [], origins: [] };

test.describe("data isolation between members", () => {
  test("the lists show only the signed-in member's own data", async ({ page }) => {
    await page.goto("/boards");
    await expect(page.getByRole("link", { name: "Sunrise" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Bob");

    await page.goto("/boards/archived");
    await expect(page.getByText("Old Board")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Bob");

    await page.goto("/statistics");
    await expect(page.getByRole("link", { name: "Sunrise" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Bob");
  });

  test("another member's board is a 404 and can't be changed or deleted", async ({ page, browser }) => {
    const { bob } = seedIds();

    for (const path of [`/boards/${bob.boardId}`, `/boards/${bob.boardId}/edit`]) {
      const response = await page.goto(path);
      expect(response.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    }

    const attempts = [
      ["patch", `/boards/${bob.boardId}`, { form: { "board[name]": "Hijacked", "board[description]": "Hijacked" } }],
      ["patch", `/boards/${bob.boardId}/archive`, {}],
      ["patch", `/boards/${bob.archivedBoardId}/unarchive`, {}],
      ["delete", `/boards/${bob.boardId}`, {}],
      ["delete", `/boards/${bob.archivedBoardId}`, {}],
      ["delete", `/images/${bob.imageId}`, {}],
    ];
    for (const [method, path, options] of attempts) {
      const response = await page.request[method](path, options);
      expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(404);
    }

    const { context, page: bobPage } = await openSession(browser, other);
    await bobPage.goto("/boards");
    await expect(bobPage.getByRole("link", { name: "Bob Trip" })).toBeVisible();
    await expect(bobPage.getByText("Bob image")).toBeVisible();
    await bobPage.goto("/boards/archived");
    await expect(bobPage.getByText("Bob Archived")).toBeVisible();
    await bobPage.goto(`/boards/${bob.boardId}`);
    await expect(bobPage.getByRole("heading", { name: "Bob Trip Board" })).toBeVisible();
    await context.close();
  });

  test("the board image endpoints refuse another member's board or image", async ({ page, browser }) => {
    const { eve, bob } = seedIds();

    const attempts = [
      ["post", `/boards/${bob.boardId}/images`, { data: { image_id: eve.imageId } }],
      ["post", `/boards/${eve.boardId}/images`, { data: { image_id: bob.imageId } }],
      ["patch", `/boards/${bob.boardId}/images/reorder`, { data: { image_ids: [bob.imageId] } }],
      ["delete", `/boards/${bob.boardId}/images/${bob.imageId}`, {}],
    ];
    for (const [method, path, options] of attempts) {
      const response = await page.request[method](path, options);
      expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(404);
    }

    const { context, page: bobPage } = await openSession(browser, other);
    await bobPage.goto(`/boards/${bob.boardId}`);
    await expect(bobPage.locator(".board-image-trigger")).toHaveCount(1);
    await context.close();

    await page.goto(`/boards/${eve.boardId}`);
    await expect(page.locator(".board-image-trigger")).toHaveCount(2);
  });

  test("another member's image is never attached as a cover", async ({ page }) => {
    const { bob } = seedIds();
    const name = `Sneaky ${Date.now()}`;

    const response = await page.request.post("/boards", {
      form: { "board[name]": name, "board[description]": "Tries to borrow an image", cover_image_id: String(bob.imageId) },
    });
    expect(response.ok()).toBe(true);

    await page.goto("/boards");
    await page.getByRole("link", { name }).click();
    await expect(page.getByText("No images added to this board yet.")).toBeVisible();
    await expect(page.locator(".board-image-trigger")).toHaveCount(0);
  });

  test("each member sees only their own boards", async ({ browser }) => {
    const { context, page } = await openSession(browser, other);

    await page.goto("/boards");
    await expect(page.getByRole("link", { name: "Bob Trip" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Sunrise");

    await page.goto("/statistics");
    await expect(page.getByRole("link", { name: "Bob Trip" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Sunrise");
    await context.close();
  });

  test.describe("as a visitor", () => {
    test.use({ storageState: visitor });

    test("nobody's data can be reached", async ({ page }) => {
      const { eve } = seedIds();

      await page.goto(`/boards/${eve.boardId}`);
      await expect(page).toHaveURL(/\/users\/sign_in/);

      for (const [method, path] of [["delete", `/images/${eve.imageId}`], ["delete", `/boards/${eve.boardId}`]]) {
        const response = await page.request[method](path, { maxRedirects: 0 });
        expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(302);
        expect(response.headers().location).toContain("/users/sign_in");
      }
    });
  });
});

test.describe("model validations through the forms", () => {
  test.describe("User on the sign up form", () => {
    test.use({ storageState: visitor });

    async function signUp(page, overrides = {}) {
      const details = {
        firstName: "Sam",
        lastName: "Signup",
        day: "1",
        month: "1",
        year: "1990",
        gender: "Other",
        email: `sam${Date.now()}${Math.floor(Math.random() * 1000)}@example.com`,
        password: "secret123",
        confirmation: "secret123",
        ...overrides,
      };
      await page.goto("/users/sign_up");
      await page.locator("#user_first_name").fill(details.firstName);
      await page.locator("#user_last_name").fill(details.lastName);
      await page.locator("#user_date_of_birth_3i").selectOption(details.day);
      await page.locator("#user_date_of_birth_2i").selectOption(details.month);
      await page.locator("#user_date_of_birth_1i").selectOption(details.year);
      await page.locator("#user_gender").selectOption(details.gender);
      await page.locator("#user_email").fill(details.email);
      await page.locator("#user_password").fill(details.password);
      await page.locator("#user_password_confirmation").fill(details.confirmation);
      await page.getByRole("button", { name: "Sign up" }).click();
    }

    test("validates presence of the required fields", async ({ page }) => {
      await page.goto("/users/sign_up");
      await page.locator("#user_first_name").fill("");
      await page.getByRole("button", { name: "Sign up" }).click();

      await expect.poll(() => page.getByText("can't be blank").count()).toBeGreaterThanOrEqual(5);
    });

    test("validates a minimum age of 13 years", async ({ page }) => {
      await signUp(page, { year: String(new Date().getFullYear()) });
      await expect(page.getByText(/at least 13 years old/)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
    });

    test("validates the email format as a .com address", async ({ page }) => {
      await signUp(page, { email: `sam${Date.now()}@example.org` });
      await expect(page.getByText("must be a valid .com address")).toBeVisible();
    });

    test("validates uniqueness of the email", async ({ page }) => {
      await signUp(page, { email: member.email.toUpperCase() });
      await expect(page.getByText("has already been taken")).toBeVisible();
    });

    test("validates the password length and confirmation", async ({ page }) => {
      await signUp(page, { password: "12345", confirmation: "12345" });
      await expect(page.getByText(/is too short \(minimum is 6 characters\)/)).toBeVisible();

      await signUp(page, { confirmation: "different123" });
      await expect(page.getByText(/doesn't match/i)).toBeVisible();
    });

    test("creates the account when everything is valid and holds it at the agreements", async ({ page }) => {
      await signUp(page);
      await expect(page).toHaveURL(/\/agreements/);
    });
  });

  test.describe("Board on its form", () => {
    test("validates presence of name and description", async ({ page }) => {
      await page.goto("/boards/new");
      await page.locator("#cover_image_id").selectOption({ label: "Sunrise image" });
      await page.getByRole("button", { name: /create board/i }).click();

      await expect(page.getByText("can't be blank")).toHaveCount(2);
    });

    test("validates presence of a cover image", async ({ page }) => {
      await page.goto("/boards/new");
      await page.getByLabel("Name").fill(`No cover ${Date.now()}`);
      await page.getByLabel("Description").fill("Missing its cover");
      await page.getByRole("button", { name: /create board/i }).click();

      await expect(page.getByText("A cover image is required")).toBeVisible();
    });

    test("validates uniqueness of the name per member, ignoring case", async ({ page }) => {
      await page.goto("/boards/new");
      await page.getByLabel("Name").fill("SUNRISE");
      await page.getByLabel("Description").fill("Same name, other case");
      await page.locator("#cover_image_id").selectOption({ label: "Sunrise image" });
      await page.getByRole("button", { name: /create board/i }).click();

      await expect(page.getByText("is already used by one of your boards")).toBeVisible();
    });

    test("only checks the name's uniqueness when it changes", async ({ page }) => {
      const { eve } = seedIds();
      await page.goto(`/boards/${eve.boardId}/edit`);
      await page.getByLabel("Description").fill("Morning mood board");
      await page.getByRole("button", { name: /update board/i }).click();

      await expect(page).toHaveURL(new RegExp(`/boards/${eve.boardId}$`));
      await expect(page.getByRole("heading", { name: "Sunrise Board" })).toBeVisible();
    });
  });

  test.describe("Image on the add image form", () => {
    async function addImage(page, { url, name }) {
      await page.goto("/boards");
      await page.getByRole("button", { name: "Add Image" }).click();
      await page.locator('#add-image-form input[name="image[url]"]').fill(url);
      await page.locator('#add-image-form input[name="image[name]"]').fill(name);
      await page.locator('input[type="submit"][value="+"]').click();
    }

    test("validates the link as an http or https address", async ({ page }) => {
      await addImage(page, { url: "ftp://example.com/a.png", name: `Pic ${Date.now()}` });
      await expect(page.locator(".alert").first()).toContainText(/must be a web link/);
    });

    test("validates the link points to an image", async ({ page }) => {
      await addImage(page, { url: "http://example.com/article.html", name: `Pic ${Date.now()}` });
      await expect(page.locator(".alert").first()).toContainText(/must be a link to an image/);
    });

    test("validates uniqueness of the link per member", async ({ page }, testInfo) => {
      const baseURL = testInfo.project.use.baseURL;
      await addImage(page, { url: `${baseURL}/apple-touch-icon.png`, name: `Pic ${Date.now()}` });
      await expect(page.locator(".alert").first()).toContainText(/already one of your images/);
    });

    test("validates uniqueness of the name per member, ignoring case", async ({ page }, testInfo) => {
      const baseURL = testInfo.project.use.baseURL;
      await addImage(page, { url: `${baseURL}/new-${Date.now()}.png`, name: "SUNRISE IMAGE" });
      await expect(page.locator(".alert").first()).toContainText(/already used by one of your images/);
    });

    test("saves a valid image and lists it", async ({ page }, testInfo) => {
      const baseURL = testInfo.project.use.baseURL;
      const name = `Valid ${Date.now()}`;
      await addImage(page, { url: `${baseURL}/valid-${Date.now()}.png`, name });

      await expect(page.locator(".alert").first()).toContainText("Image added successfully.");
      await expect(page.locator(".draggable-image", { hasText: name })).toBeVisible();
    });
  });

  test.describe("Contact on the contact form", () => {
    test("copies the member's name and email, which can't be edited", async ({ page }) => {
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

    test("validates a minimum message length of 40 characters", async ({ page }) => {
      await page.goto("/contacts/new");
      await page.getByLabel("Write Message").fill("m".repeat(39));
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText("must be at least 40 characters long")).toBeVisible();
    });

    test("sends a message of 40 characters and returns to the boards", async ({ page }) => {
      await page.goto("/contacts/new");
      await page.getByLabel("Write Message").fill("m".repeat(40));
      await page.getByRole("button", { name: "Send" }).click();

      await expect(page).toHaveURL(/\/boards$/);
      await expect(page.locator(".alert").first()).toContainText("successfully sent");
    });
  });

  test.describe("User on the profile form", () => {
    async function openProfile(page) {
      await page.goto("/boards");
      await page.locator("#navbarDropdown").click();
      await page.getByRole("link", { name: "My Profile" }).click();
    }

    test("validates presence of the first name", async ({ page }) => {
      await openProfile(page);
      await page.getByLabel("First name").fill("");
      await page.getByRole("button", { name: "Update" }).click();
      await expect(page.getByText("can't be blank")).toBeVisible();
    });

    test("validates the email format as a .com address", async ({ page }) => {
      await openProfile(page);
      await page.getByLabel("Email").fill("someone@example.org");
      await page.getByRole("button", { name: "Update" }).click();
      await expect(page.getByText("must be a valid .com address")).toBeVisible();
    });

    test("validates uniqueness of the email against other members", async ({ page }) => {
      await openProfile(page);
      await page.getByLabel("Email").fill(other.email);
      await page.getByRole("button", { name: "Update" }).click();
      await expect(page.getByText("has already been taken")).toBeVisible();
    });
  });
});
