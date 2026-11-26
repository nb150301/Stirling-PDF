import { test, expect } from "@editor/tests/helpers/stub-test-base";
import type { Page, Route } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import { uploadFiles } from "@editor/tests/helpers/ui-helpers";

/**
 * Screenshot walkthrough of the Automate tool in every state it can reach
 * without a backend. Throwaway harness for UI review; PNGs land in
 * $SHOT_DIR (default screenshots/automate-walkthrough) as NN_view_<theme>.png.
 */

const SHOT_DIR = path.resolve(
  process.cwd(),
  process.env.SHOT_DIR ?? "screenshots/automate-walkthrough",
);
const SAMPLE_PDF = path.resolve(
  process.cwd(),
  "src/editor/core/tests/test-fixtures/sample.pdf",
);

const SAVED = [
  {
    id: "automation-seed-1",
    name: "Invoice cleanup",
    description: "Rotate scanned invoices upright, then shrink them for email.",
    icon: "CompressIcon",
    operations: [
      { operation: "rotate", parameters: { angle: 90 } },
      { operation: "compress", parameters: { compressionLevel: 5 } },
    ],
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
  },
  {
    id: "automation-seed-2",
    name: "Contract prep",
    description: "",
    icon: "SettingsIcon",
    operations: [
      { operation: "rotate", parameters: { angle: 180 } },
      { operation: "compress", parameters: { compressionLevel: 2 } },
      { operation: "rotate", parameters: { angle: 180 } },
    ],
    createdAt: "2026-11-02T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
  },
];

async function seedAutomations(
  page: Page,
  records: typeof SAVED,
): Promise<void> {
  await page.addInitScript((recs) => {
    const del = indexedDB.deleteDatabase("StirlingPDF_Automations");
    del.onsuccess =
      del.onerror =
      del.onblocked =
        () => {
          if (recs.length === 0) return;
          const open = indexedDB.open("StirlingPDF_Automations", 1);
          open.onupgradeneeded = () => {
            const store = open.result.createObjectStore("automations", {
              keyPath: "id",
            });
            store.createIndex("name", "name", { unique: false });
            store.createIndex("createdAt", "createdAt", { unique: false });
          };
          open.onsuccess = () => {
            const db = open.result;
            db.onversionchange = () => db.close();
            const tx = db.transaction("automations", "readwrite");
            for (const r of recs) tx.objectStore("automations").put(r);
            tx.oncomplete = () => db.close();
          };
        };
  }, records);
}

async function stubToolEndpoints(page: Page, fail = false): Promise<void> {
  const pdf = fs.readFileSync(SAMPLE_PDF);
  const handler = (route: Route) =>
    fail
      ? route.fulfill({
          status: 500,
          json: { message: "Compression failed: the file is corrupt" },
        })
      : route.fulfill({
          status: 200,
          contentType: "application/pdf",
          headers: { "content-disposition": 'attachment; filename="out.pdf"' },
          body: pdf,
        });
  await page.route("**/api/v1/general/rotate-pdf", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/pdf",
      headers: { "content-disposition": 'attachment; filename="out.pdf"' },
      body: pdf,
    }),
  );
  await page.route("**/api/v1/misc/compress-pdf", handler);
}

async function enableDark(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("mantine-color-scheme", "dark");
    localStorage.setItem("mantine-color-scheme-value", "dark");
  });
  await page.emulateMedia({ colorScheme: "dark" });
}

async function settle(page: Page, ms = 400): Promise<void> {
  await page.waitForTimeout(ms);
}

async function gotoAutomate(page: Page): Promise<void> {
  await page.goto("/automate", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: /^New$/ })).toBeVisible({
    timeout: 20_000,
  });
}

async function openBuilder(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^New$/ }).click();
  await expect(page.getByLabel(/^Name/)).toBeVisible();
}

async function pickToolInSlot(
  page: Page,
  slot: number,
  toolName: RegExp,
): Promise<void> {
  const input = page.getByPlaceholder(/Search tools/i).nth(slot);
  await input.click();
  await page.keyboard.type(toolName.source.replace(/\\/g, ""));
  await page.getByRole("button", { name: toolName }).first().click();
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`Automate walkthrough (${theme})`, () => {
    test.use({ autoGoto: false, viewport: { width: 1440, height: 900 } });

    const shot = (page: Page, name: string) =>
      page.screenshot({ path: path.join(SHOT_DIR, `${name}_${theme}.png`) });

    test.beforeEach(async ({ page }) => {
      if (theme === "dark") await enableDark(page);
    });

    test("01_selection_first_visit", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await settle(page);
      await shot(page, "01_selection_first_visit");
    });

    test("02_selection_with_saved", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await expect(page.getByText("Invoice cleanup").first()).toBeVisible();
      await settle(page);
      await shot(page, "02_selection_with_saved");
    });

    test("03_saved_entry_menu", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page.getByText("Invoice cleanup").first().hover();
      await page
        .getByRole("button", { name: /Open menu for Invoice cleanup/i })
        .click();
      await expect(
        page.getByRole("menuitem", { name: /Delete/i }),
      ).toBeVisible();
      await settle(page);
      await shot(page, "03_saved_entry_menu");
    });

    test("03b_delete_confirm", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page.getByText("Invoice cleanup").first().hover();
      await page
        .getByRole("button", { name: /Open menu for Invoice cleanup/i })
        .click();
      await page.getByRole("menuitem", { name: /Delete/i }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await settle(page);
      await shot(page, "03b_delete_confirm");
    });

    test("04_suggested_tooltip", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await page
        .getByText(/Secure PDF Ingestion/i)
        .first()
        .hover();
      await expect(
        page.getByRole("button", { name: "Secure PDF Ingestion" }).first(),
      ).toBeVisible({ timeout: 5_000 });
      await settle(page);
      await shot(page, "04_suggested_tooltip");
    });

    test("04b_suggested_preview", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await page
        .getByText(/Secure PDF Ingestion/i)
        .first()
        .click();
      await expect(
        page.getByRole("button", { name: /^Run (automation|on \d+ files?)$/i }),
      ).toBeVisible();
      await settle(page);
      await shot(page, "04b_suggested_preview");
    });

    test("05_create_new_menu_import", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      const importButton = page.getByRole("button", { name: /^Import$/ });
      await importButton.hover();
      await expect(importButton).toBeVisible();
      await settle(page);
      await shot(page, "05_create_new_menu_import");
    });

    test("06_import_modal", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await page.getByRole("button", { name: /^Import$/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await settle(page);
      await shot(page, "06_import_modal");
    });

    test("07_builder_empty", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await settle(page);
      await shot(page, "07_builder_empty");
    });

    test("07b_builder_unsaved_warning", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await page.getByLabel(/^Name/).fill("Weekly report");
      await page.getByRole("button", { name: /^Cancel$/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await settle(page);
      await shot(page, "07b_builder_unsaved_warning");
    });

    test("08_builder_tool_picker_open", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await page
        .getByPlaceholder(/Search tools/i)
        .first()
        .click();
      await settle(page);
      await shot(page, "08_builder_tool_picker_open");
    });

    test("09_builder_not_configured", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await pickToolInSlot(page, 0, /Compress/);
      await expect(page.getByText(/Default settings/i).first()).toBeVisible();
      await settle(page);
      await shot(page, "09_builder_not_configured");
    });

    test("09b_builder_needs_settings", async ({ page }) => {
      await gotoAutomate(page);
      await openBuilder(page);
      await pickToolInSlot(page, 0, /Add Watermark/);
      await expect(page.getByText(/Needs settings/i).first()).toBeVisible();
      await page.getByRole("button", { name: /^Done$/ }).click();
      await page.getByRole("button", { name: /Add step/i }).click();
      await pickToolInSlot(page, 0, /Compress/);
      await page.mouse.move(5, 5);
      await settle(page);
      await shot(page, "09b_builder_needs_settings");
    });

    test("10_builder_config_modal", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await pickToolInSlot(page, 0, /Compress/);
      await page
        .getByRole("button", { name: /Step settings/i })
        .first()
        .click();
      await expect(page.getByRole("button", { name: /^Done$/ })).toBeVisible();
      await settle(page, 700);
      await shot(page, "10_builder_config_modal");
    });

    test("11_builder_ready_to_save", async ({ page }) => {
      await seedAutomations(page, []);
      await gotoAutomate(page);
      await openBuilder(page);
      await page.getByLabel(/^Name/).fill("Weekly report");
      await pickToolInSlot(page, 0, /Compress/);
      await page.getByRole("button", { name: /Add step/i }).click();
      await pickToolInSlot(page, 0, /Rotate/);
      await settle(page);
      await shot(page, "11_builder_ready_to_save");
    });

    test("12_edit_saved", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page.getByText("Invoice cleanup").first().hover();
      await page
        .getByRole("button", { name: /Open menu for Invoice cleanup/i })
        .click();
      await page.getByRole("menuitem", { name: /Edit/i }).click();
      await expect(page.getByLabel(/^Name/)).toHaveValue("Invoice cleanup");
      await settle(page);
      await shot(page, "12_edit_saved");
    });

    test("12b_edit_three_steps", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page.getByText("Contract prep").first().hover();
      await page
        .getByRole("button", { name: /Open menu for Contract prep/i })
        .click();
      await page.getByRole("menuitem", { name: /Edit/i }).click();
      await expect(page.getByLabel(/^Name/)).toHaveValue("Contract prep");
      await page
        .getByRole("button", { name: /Add step/i })
        .scrollIntoViewIfNeeded();
      await page.getByTestId("automation-step-card").nth(1).hover();
      await settle(page);
      await shot(page, "12b_edit_three_steps");
    });

    test("13_run_no_files", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page.getByText("Invoice cleanup").first().click();
      await expect(
        page.getByRole("button", { name: /^Run (automation|on \d+ files?)$/i }),
      ).toBeVisible();
      await settle(page);
      await shot(page, "13_run_no_files");
    });

    test("14_run_with_files", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await uploadFiles(page, SAMPLE_PDF);
      await page.goto("/automate", { waitUntil: "domcontentloaded" });
      await page.getByText("Invoice cleanup").first().click();
      await expect(
        page.getByRole("button", { name: /^Run (automation|on \d+ files?)$/i }),
      ).toBeEnabled({ timeout: 15_000 });
      await settle(page);
      await shot(page, "14_run_with_files");
    });

    test("15_run_complete", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await stubToolEndpoints(page);
      await gotoAutomate(page);
      await uploadFiles(page, SAMPLE_PDF);
      await page.goto("/automate", { waitUntil: "domcontentloaded" });
      await page.getByText("Invoice cleanup").first().click();
      const run = page.getByRole("button", {
        name: /^Run (automation|on \d+ files?)$/i,
      });
      await expect(run).toBeEnabled({ timeout: 15_000 });
      await run.click();
      await expect(page.getByTestId("download-result-button")).toBeVisible({
        timeout: 20_000,
      });
      await settle(page, 800);
      await shot(page, "15_run_complete");
    });

    test("15b_suggested_run_complete_save", async ({ page }) => {
      await seedAutomations(page, []);
      const pdf = fs.readFileSync(SAMPLE_PDF);
      await page.route(/\/api\/v1\/(security|misc|general)\//, (route) =>
        route.request().method() === "POST"
          ? route.fulfill({
              status: 200,
              contentType: "application/pdf",
              headers: {
                "content-disposition": 'attachment; filename="out.pdf"',
              },
              body: pdf,
            })
          : route.fallback(),
      );
      await gotoAutomate(page);
      await uploadFiles(page, SAMPLE_PDF);
      await page.goto("/automate", { waitUntil: "domcontentloaded" });
      await page.getByText("Security Workflow").first().click();
      const run = page.getByRole("button", {
        name: /^Run (automation|on \d+ files?)$/i,
      });
      await expect(run).toBeEnabled({ timeout: 15_000 });
      await run.click();
      await expect(
        page.getByRole("button", { name: /^Run again$/ }),
      ).toBeVisible({ timeout: 20_000 });
      await settle(page, 800);
      await shot(page, "15b_suggested_run_complete_save");
    });

    test("16_run_error", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await stubToolEndpoints(page, true);
      await gotoAutomate(page);
      await uploadFiles(page, SAMPLE_PDF);
      await page.goto("/automate", { waitUntil: "domcontentloaded" });
      await page.getByText("Invoice cleanup").first().click();
      const run = page.getByRole("button", {
        name: /^Run (automation|on \d+ files?)$/i,
      });
      await expect(run).toBeEnabled({ timeout: 15_000 });
      await run.click();
      await expect(page.getByRole("button", { name: /^Retry$/ })).toBeVisible({
        timeout: 20_000,
      });
      await settle(page, 800);
      await shot(page, "16_run_error");
    });

    test("17_selection_narrow", async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 });
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await settle(page);
      await shot(page, "17_selection_narrow");
    });
  });
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`Automate to Processor hand-off (${theme})`, () => {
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

    const shot = (page: Page, name: string) =>
      page.screenshot({ path: path.join(SHOT_DIR, `${name}_${theme}.png`) });

    test.beforeEach(async ({ page }) => {
      if (theme === "dark") await enableDark(page);
      for (const [pattern, json] of [
        ["**/api/v1/policies", []],
        ["**/api/v1/policies/runs", []],
        ["**/api/v1/policies/overview", { pipelines: [] }],
        ["**/api/v1/sources", { sources: [] }],
        ["**/api/v1/team/my", []],
      ] as const) {
        await page.route(pattern, (route) => route.fulfill({ json }));
      }
    });

    test("18_menu_run_on_folder", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await gotoAutomate(page);
      await page
        .getByRole("button", { name: /Open menu for Invoice cleanup/i })
        .click();
      await expect(
        page.getByRole("menuitem", { name: /Run on a folder automatically/i }),
      ).toBeVisible();
      await settle(page);
      await shot(page, "18_menu_run_on_folder");
    });

    test("19_run_complete_run_on_folder", async ({ page }) => {
      await seedAutomations(page, SAVED);
      await stubToolEndpoints(page);
      await gotoAutomate(page);
      await uploadFiles(page, SAMPLE_PDF);
      await page.goto("/automate", { waitUntil: "domcontentloaded" });
      await page.getByText("Invoice cleanup").first().click();
      const run = page.getByRole("button", {
        name: /^Run (automation|on \d+ files?)$/i,
      });
      await expect(run).toBeEnabled({ timeout: 15_000 });
      await run.click();
      const cta = page.getByRole("button", {
        name: /Run this on every new file/i,
      });
      await expect(cta).toBeVisible({ timeout: 20_000 });
      await settle(page, 800);
      await shot(page, "19_run_complete_run_on_folder");

      await cta.click();
      await expect(page).toHaveURL(/\/processor\/pipelines\/new/, {
        timeout: 20_000,
      });
      await expect(page.getByText(/Invoice cleanup/).first()).toBeVisible({
        timeout: 20_000,
      });
      await settle(page, 1200);
      await shot(page, "20_processor_pipeline_from_automation");
    });
  });
}
