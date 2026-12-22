const { defineConfig, devices } = require("@playwright/test");

const PORT = process.env.E2E_PORT || 3001;
const baseURL = `http://127.0.0.1:${PORT}`;
const authFile = ".auth/user.json";

module.exports = defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "sh scripts/start-server.sh",
    url: `${baseURL}/up`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    stdout: "pipe",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.js/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], storageState: authFile },
      dependencies: ["setup"],
      testIgnore: /auth\.setup\.js/,
    },
    {
      name: "iphone",
      use: { ...devices["iPhone 13"], storageState: authFile },
      dependencies: ["setup"],
      testMatch: /responsive\.spec\.js/,
    },
    {
      name: "ipad",
      use: { ...devices["iPad Mini"], storageState: authFile },
      dependencies: ["setup"],
      testMatch: /responsive\.spec\.js/,
    },
  ],
});
