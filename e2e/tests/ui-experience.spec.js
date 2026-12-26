const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { member, noAgreements } = require("../support/users");
const { login } = require("../support/login");

test.use({ storageState: { cookies: [], origins: [] } });

const slideTitles = [
  "Review your boards",
  "Add, Drag & Drop images",
  "Organize a board",
  "Run a board",
  "Review your archived boards",
  "Analyze your boards' stats",
];

function uniqueEmail(prefix = "ui") {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 100000)}@example.com`;
}

test.describe("a visitor on the tutorial page", () => {
  test("lands on the tutorial from the root address and sees the navigation for visitors", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Tutorial" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "My Boards" })).toHaveCount(0);
  });

  test("can page through every slide with the Next button and see each title, text and image", async ({ page }) => {
    await page.goto("/tutorial");
    for (let i = 0; i < slideTitles.length; i++) {
      const active = page.locator(".carousel-item.active");
      await expect(active.locator("h3")).toHaveText(slideTitles[i]);
      await expect(active.locator("p")).not.toBeEmpty();
      await expect(active.locator("img")).toBeVisible();
      expect(await active.locator("img").evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(page.locator(".carousel-indicators button.active")).toHaveAttribute("aria-label", new RegExp(`^Slide ${i + 1}`));
      if (i < slideTitles.length - 1) {
        await page.getByRole("button", { name: "Next" }).click();
        await expect(page.locator(".carousel-item.active h3")).not.toHaveText(slideTitles[i]);
      }
    }
  });

  test("can page back from the last slide to the first with the Previous button", async ({ page }) => {
    await page.goto("/tutorial");
    await page.getByRole("button", { name: /Slide 6/ }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[5]);
    for (let i = slideTitles.length - 2; i >= 0; i--) {
      await page.getByRole("button", { name: "Previous" }).click();
      await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[i]);
    }
  });

  test("goes around from the last slide to the first and from the first to the last", async ({ page }) => {
    await page.goto("/tutorial");
    await page.getByRole("button", { name: "Previous" }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[5]);
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[0]);
  });

  test("can move through the slides with the keyboard arrows", async ({ page }) => {
    await page.goto("/tutorial");
    for (let i = 1; i < slideTitles.length; i++) {
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[i]);
    }
    for (let i = slideTitles.length - 2; i >= 0; i--) {
      await page.keyboard.press("ArrowLeft");
      await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[i]);
    }
  });

  test("can jump to any slide with the indicators", async ({ page }) => {
    await page.goto("/tutorial");
    for (const index of [3, 1, 5, 0, 4, 2]) {
      await page.getByRole("button", { name: `Slide ${index + 1}` }).click();
      await expect(page.locator(".carousel-item.active h3")).toHaveText(slideTitles[index]);
    }
  });

  test("keeps the visitor on the tutorial after using the slider", async ({ page }) => {
    await page.goto("/tutorial");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page).toHaveURL(/\/tutorial$/);
  });
});

test.describe("a visitor signing up", () => {
  async function fillSignUp(page, overrides = {}) {
    const details = {
      firstName: "Sam",
      lastName: "Signup",
      day: "1",
      month: "1",
      year: "1990",
      gender: "Other",
      email: uniqueEmail("signup"),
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
    return details;
  }

  test("reaches the sign up form from the login page", async ({ page }) => {
    await page.goto("/users/sign_in");
    await page.getByRole("link", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/users\/sign_up/);
    await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
  });

  test("shows every field of the form", async ({ page }) => {
    await page.goto("/users/sign_up");
    for (const id of ["first_name", "last_name", "date_of_birth_3i", "date_of_birth_2i", "date_of_birth_1i", "gender", "email", "password", "password_confirmation"]) {
      await expect(page.locator(`#user_${id}`)).toBeVisible();
    }
  });

  test("rejects an empty form and names each required field", async ({ page }) => {
    await page.goto("/users/sign_up");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/users$|\/users\/sign_up/);
    await expect.poll(() => page.getByText("can't be blank").count()).toBeGreaterThanOrEqual(5);
  });

  for (const [field, overrides] of [
    ["first name", { firstName: "" }],
    ["last name", { lastName: "" }],
    ["email", { email: "" }],
    ["password", { password: "", confirmation: "" }],
  ]) {
    test(`rejects a missing ${field} and keeps the visitor on the form`, async ({ page }) => {
      await fillSignUp(page, overrides);
      await expect(page.getByText("can't be blank").first()).toBeVisible();
      await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
    });
  }

  for (const email of ["plainaddress", "missing-at.com", "user@example", "user@example.org", "user@example.net", "user @example.com"]) {
    test(`rejects the email "${email}"`, async ({ page }) => {
      await fillSignUp(page, { email });
      await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
      await expect(page.locator(".invalid-feedback, .error, .form-error").first()).toBeVisible();
    });
  }

  test("accepts an email written in capitals", async ({ page }) => {
    const email = uniqueEmail("CAPS");
    await fillSignUp(page, { email: email.toUpperCase() });
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("rejects an email that already has an account, in any case", async ({ page }) => {
    await fillSignUp(page, { email: member.email });
    await expect(page.getByText("has already been taken")).toBeVisible();
    await fillSignUp(page, { email: member.email.toUpperCase() });
    await expect(page.getByText("has already been taken")).toBeVisible();
  });

  test("rejects a password shorter than 6 characters and accepts exactly 6", async ({ page }) => {
    await fillSignUp(page, { password: "12345", confirmation: "12345" });
    await expect(page.getByText(/is too short \(minimum is 6 characters\)/)).toBeVisible();

    await fillSignUp(page, { password: "123456", confirmation: "123456" });
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("rejects a password confirmation that does not match", async ({ page }) => {
    await fillSignUp(page, { confirmation: "different123" });
    await expect(page.getByText(/doesn't match/i)).toBeVisible();
  });

  test("rejects a date of birth under 13 years and accepts an older one", async ({ page }) => {
    const year = new Date().getFullYear();
    await fillSignUp(page, { year: String(year - 5) });
    await expect(page.getByText(/at least 13 years old/)).toBeVisible();

    await fillSignUp(page, { year: String(year - 30) });
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("keeps the typed names and email after a rejected submission", async ({ page }) => {
    await fillSignUp(page, { firstName: "Keep", lastName: "Typed", email: "kept@example.org" });
    await expect(page.locator("#user_first_name")).toHaveValue("Keep");
    await expect(page.locator("#user_last_name")).toHaveValue("Typed");
    await expect(page.locator("#user_email")).toHaveValue("kept@example.org");
    await expect(page.locator("#user_password")).toHaveValue("");
  });

  test("creates the account, holds it at the agreements, and opens the boards once they are accepted", async ({ page }) => {
    const details = await fillSignUp(page, { firstName: "Journey" });
    await expect(page).toHaveURL(/\/agreements/);
    await page.goto("/boards");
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
    await expect(page.locator(".alert")).toContainText(/agreements are saved/i);
    await expect(page.getByRole("heading", { name: "Journey's Boards" })).toBeVisible();

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await login(page, { email: details.email, password: details.password });
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
  });
});

test.describe("a member recovering a forgotten password", () => {
  test("reaches the form from the login page", async ({ page }) => {
    await page.goto("/users/sign_in");
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await expect(page).toHaveURL(/\/users\/password\/new/);
    await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeFocused();
  });

  test("asks for the reset instructions with a registered email and gets a confirmation", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").fill(member.email);
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page).toHaveURL(/\/users\/sign_in/);
    await expect(page.locator(".alert")).toContainText(/receive an email with instructions on how to reset your password/i);
  });

  test("accepts the registered email in capitals and with spaces around it", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").fill(`  ${member.email.toUpperCase()}  `);
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page).toHaveURL(/\/users\/sign_in/);
    await expect(page.locator(".alert")).toContainText(/receive an email/i);
  });

  test("rejects an empty email", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").evaluate((input) => input.removeAttribute("required"));
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page.getByText("can't be blank")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  });

  test("rejects an email that has no account", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").fill(uniqueEmail("nobody"));
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page.getByText("not found")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  });

  test("rejects an address that is not an email", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").evaluate((input) => (input.type = "text"));
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page.getByText("not found")).toBeVisible();
  });

  test("shows an invalid reset link as an error and not as a form", async ({ page }) => {
    await page.goto("/users/password/edit?reset_password_token=not-a-real-token");
    await page.getByLabel(/^New password/).fill("newsecret123");
    await page.getByLabel(/Confirm/).fill("newsecret123");
    await page.getByRole("button", { name: /change my password/i }).click();
    await expect(page.getByText(/reset password token is invalid/i).first()).toBeVisible();
  });

  test("can go back to the login page and the sign up page from the form", async ({ page }) => {
    await page.goto("/users/password/new");
    await page.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/users\/sign_in/);
    await page.goto("/users/password/new");
    await page.getByRole("link", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/users\/sign_up/);
  });
});

function resetLinkFor(email) {
  const file = path.join(__dirname, "..", ".mail", email);
  const body = fs.readFileSync(file, "utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "=");
  const matches = [...body.matchAll(/https?:\/\/[^"\s<]*reset_password_token=[^"\s<&]+/g)];
  return new URL(matches[matches.length - 1][0]).pathname + new URL(matches[matches.length - 1][0]).search;
}

test.describe("a user resetting a forgotten password end to end", () => {
  async function createAccount(page, password) {
    const email = uniqueEmail("reset");
    await page.goto("/users/sign_up");
    await page.locator("#user_first_name").fill("Reset");
    await page.locator("#user_last_name").fill("Flow");
    await page.locator("#user_date_of_birth_3i").selectOption("1");
    await page.locator("#user_date_of_birth_2i").selectOption("1");
    await page.locator("#user_date_of_birth_1i").selectOption("1990");
    await page.locator("#user_gender").selectOption("Other");
    await page.locator("#user_email").fill(email);
    await page.locator("#user_password").fill(password);
    await page.locator("#user_password_confirmation").fill(password);
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/agreements/);
    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    return email;
  }

  async function requestReset(page, email) {
    await page.goto("/users/password/new");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send me reset password instructions" }).click();
    await expect(page.locator(".alert")).toContainText(/receive an email/i);
    await expect.poll(() => fs.existsSync(path.join(__dirname, "..", ".mail", email))).toBe(true);
  }

  async function submitNewPassword(page, password, confirmation = password) {
    await page.locator("#user_password").fill(password);
    await page.locator("#user_password_confirmation").fill(confirmation);
    await page.getByRole("button", { name: "Change my password" }).click();
  }

  test("requests the link, sets a new password from it, and logs in with the new one only", async ({ page }) => {
    const email = await createAccount(page, "oldsecret123");
    await requestReset(page, email);

    await page.goto(resetLinkFor(email));
    await expect(page.getByRole("heading", { name: "Change your password" })).toBeVisible();
    await submitNewPassword(page, "brandnew456");
    await expect(page).toHaveURL(/\/agreements/);

    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();

    await login(page, { email, password: "oldsecret123" });
    await expect(page.locator(".alert")).toContainText(/invalid/i);
    await login(page, { email, password: "brandnew456" });
    await expect(page.getByRole("link", { name: "My Boards", exact: true })).toBeVisible();
  });

  test("rejects a new password that is too short or does not match and keeps the link usable", async ({ page }) => {
    const email = await createAccount(page, "oldsecret123");
    await requestReset(page, email);
    const link = resetLinkFor(email);

    await page.goto(link);
    await submitNewPassword(page, "123");
    await expect(page.getByText(/is too short/i)).toBeVisible();

    await submitNewPassword(page, "brandnew456", "different789");
    await expect(page.getByText(/doesn't match/i)).toBeVisible();

    await submitNewPassword(page, "brandnew456");
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("a reset link works only once", async ({ page }) => {
    const email = await createAccount(page, "oldsecret123");
    await requestReset(page, email);
    const link = resetLinkFor(email);

    await page.goto(link);
    await submitNewPassword(page, "brandnew456");
    await expect(page).toHaveURL(/\/agreements/);
    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();

    await page.goto(link);
    await submitNewPassword(page, "another789");
    await expect(page.getByText(/reset password token is invalid/i).first()).toBeVisible();
  });

  test("the old password keeps working until the new one is set", async ({ page }) => {
    const email = await createAccount(page, "oldsecret123");
    await requestReset(page, email);
    await login(page, { email, password: "oldsecret123" });
    await expect(page.getByRole("link", { name: "My Boards", exact: true })).toBeVisible();
  });
});

test.describe("a member logging in", () => {
  test("sees the login form with email, password and remember me", async ({ page }) => {
    await page.goto("/users/sign_in");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByLabel(/Remember me/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  });

  test("logs in with the right credentials and lands on the boards", async ({ page }) => {
    await login(page, member);
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
    await page.goto("/boards");
    await expect(page.getByRole("heading", { name: `${member.firstName}'s Boards` })).toBeVisible();
  });

  test("logs in with the email in capitals", async ({ page }) => {
    await login(page, { email: member.email.toUpperCase(), password: member.password });
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
  });

  test("is refused with a wrong password, an unknown email or empty fields", async ({ page }) => {
    for (const credentials of [
      { email: member.email, password: "wrong-password" },
      { email: uniqueEmail("ghost"), password: member.password },
      { email: "", password: "" },
    ]) {
      await login(page, credentials);
      await expect(page.locator(".alert")).toContainText(/invalid/i);
      await expect(page.getByRole("link", { name: "My Boards" })).toHaveCount(0);
    }
  });

  test("is sent back to the page they asked for after logging in", async ({ page }) => {
    await page.goto("/statistics");
    await expect(page).toHaveURL(/\/users\/sign_in/);
    await page.getByLabel("Email").fill(member.email);
    await page.getByLabel("Password").fill(member.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/statistics/);
  });

  test("stays signed in across pages and is signed out after logging out", async ({ page }) => {
    await login(page, member);
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
    await page.goto("/statistics");
    await expect(page).toHaveURL(/\/statistics/);
    await page.locator("#navbarDropdown").click();
    await page.getByRole("link", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await page.goto("/statistics");
    await expect(page).toHaveURL(/\/users\/sign_in/);
  });

  test("keeps a member without accepted agreements at the agreements page", async ({ page }) => {
    await login(page, noAgreements);
    await expect(page).toHaveURL(/\/agreements/);
  });

  test("a signed in member who opens the login page is sent away from it", async ({ page }) => {
    await login(page, member);
    await expect(page.getByRole("link", { name: "My Boards" })).toBeVisible();
    await page.goto("/users/sign_in");
    await expect(page).not.toHaveURL(/\/users\/sign_in/);
  });
});

test.describe("a visitor using the footer social links", () => {
  const links = [
    { icon: "fa-github", url: "https://github.com/Emmanuel-108" },
    { icon: "fa-linkedin", url: "https://www.linkedin.com/in/emanuel-f" },
    { icon: "fa-briefcase", url: "https://emanuelf-portafolio.netlify.app" },
  ];

  test("sees the three social links in the footer on the tutorial page", async ({ page }) => {
    await page.goto("/tutorial");
    const footerLinks = page.locator("footer .footer-links a");
    await expect(footerLinks).toHaveCount(3);
    for (const [index, { icon, url }] of links.entries()) {
      await expect(footerLinks.nth(index).locator(`i.${icon}`)).toBeVisible();
      await expect(footerLinks.nth(index)).toHaveAttribute("href", url);
      await expect(footerLinks.nth(index)).toHaveAttribute("target", "_blank");
    }
  });

  for (const { icon, url } of links) {
    test(`opens ${url} in a new tab and keeps the tutorial open`, async ({ page, context }) => {
      await context.route(/^https:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>external</title>" }));
      await page.goto("/tutorial");
      const [popup] = await Promise.all([context.waitForEvent("page"), page.locator(`footer .footer-links a:has(i.${icon})`).click()]);
      await popup.waitForLoadState();
      expect(popup.url().replace(/\/$/, "")).toBe(url);
      await expect(page).toHaveURL(/\/tutorial$/);
      await expect(page.getByRole("heading", { name: "Tutorial" })).toBeVisible();
    });
  }

  test("finds the same links in the footer of the login and sign up pages", async ({ page }) => {
    for (const path of ["/users/sign_in", "/users/sign_up"]) {
      await page.goto(path);
      await expect(page.locator("footer .footer-links a")).toHaveCount(3);
    }
  });
});
