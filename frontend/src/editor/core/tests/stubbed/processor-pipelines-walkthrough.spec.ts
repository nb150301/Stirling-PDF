import { test, expect } from "@editor/tests/helpers/stub-test-base";
import type { Page } from "@playwright/test";
import path from "node:path";

/** Throwaway capture of the Processor pipelines surfaces next to Automate. */

const SHOT_DIR = path.resolve(process.cwd(), "screenshots/processor-pipelines");

async function stubProcessor(page: Page): Promise<void> {
  for (const [pattern, json] of [
    ["**/api/v1/policies", []],
    ["**/api/v1/policies/runs", []],
    ["**/api/v1/policies/overview", { pipelines: [] }],
    ["**/api/v1/sources", { sources: [] }],
    ["**/api/v1/team/my", []],
  ] as const) {
    await page.route(pattern, (route) => route.fulfill({ json }));
  }
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`Processor pipelines (${theme})`, () => {
    test.use({
      stubOptions: {
        enableLogin: true,
        user: {
          id: 1,
          username: "admin",
          email: "admin@example.com",
          role: "ROLE_ADMIN",
          portalAccess: true,
        },
      },
      seedJwt: true,
      autoGoto: false,
      viewport: { width: 1440, height: 900 },
    });

    test.beforeEach(async ({ page }) => {
      if (theme === "dark") {
        await page.addInitScript(() => {
          localStorage.setItem("mantine-color-scheme", "dark");
          localStorage.setItem("mantine-color-scheme-value", "dark");
        });
        await page.emulateMedia({ colorScheme: "dark" });
      }
      await stubProcessor(page);
    });

    test("P1_pipelines_list", async ({ page }) => {
      await page.goto("/processor/pipelines");
      await expect(page.locator("#portal-search-input")).toBeVisible({
        timeout: 20_000,
      });
      await page.waitForTimeout(1200);
      await page.screenshot({
        path: path.join(SHOT_DIR, `P1_pipelines_list_${theme}.png`),
        fullPage: true,
      });
    });

    test("P2_pipeline_new", async ({ page }) => {
      await page.goto("/processor/pipelines/new");
      await expect(page.locator("#portal-search-input")).toBeVisible({
        timeout: 20_000,
      });
      await page.waitForTimeout(1500);
      await page.screenshot({
        path: path.join(SHOT_DIR, `P2_pipeline_new_${theme}.png`),
        fullPage: true,
      });
    });
  });
}
