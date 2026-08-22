import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { E2E_SCREENSHOT_DIR } from "./runtime";

test.describe.configure({ mode: "serial" });

function trackBrowserErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  return { consoleErrors, pageErrors };
}

async function expectNoUnexpectedErrors(errors: { consoleErrors: string[]; pageErrors: string[] }) {
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
}

async function capture(page: Page, filename: string) {
  mkdirSync(E2E_SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(E2E_SCREENSHOT_DIR, filename),
    fullPage: true,
  });
}

test("Federation and Sentinel command center proves deterministic poisoning protection", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackBrowserErrors(page);

  await page.goto("/federation");
  await expect(page.getByRole("heading", { name: /MedX Federation Command Center/i })).toBeVisible();
  await expect(page.getByText(/Raw records remain hospital-local/i)).toBeVisible();
  await expect(page.getByText(/SAVED VERIFIED RUN/i).first()).toBeVisible();
  await expect(page.getByText(/Clinical event -> pharmacist outcome -> structured hospital-local evidence/i)).toBeVisible();
  await capture(page, "stage6-federation-command-center-initial.png");

  await page.getByRole("button", { name: /Replay Verified Proof/i }).first().click();
  await expect(page.getByRole("status")).toContainText(/No Flower run, database write, or trust-history update/i);

  const persistedProof = page.getByText(/Ordinary FedAvg false negatives: 20; Sentinel false negatives: 12/i);
  if (!(await persistedProof.isVisible({ timeout: 15_000 }).catch(() => false))) {
    await page.getByRole("button", { name: /Run Poisoning Comparison/i }).first().click();
    await expect(page.getByRole("status")).toContainText(/Live Flower\/Sentinel execution/i);
  }
  await expect(persistedProof).toBeVisible({ timeout: 120_000 });

  await expect(page.getByText("MEDX-CHN-001").first()).toBeVisible();
  await expect(page.getByText("MEDX-REN-002").first()).toBeVisible();
  await expect(page.getByText("MEDX-ALG-003").first()).toBeVisible();
  await expect(page.getByText(/Positive-risk rate/i).first()).toBeVisible();
  await expect(page.getByText(/Workflow-derived/i).first()).toBeVisible();
  await expect(page.getByText(/Synthetic/i).first()).toBeVisible();
  await expect(page.getByText("QUARANTINE").first()).toBeVisible();
  await expect(page.getByText(/effective weight 0/i).first()).toBeVisible();
  await expect(page.getByText(/8 fewer false negatives/i)).toBeVisible();
  await capture(page, "stage6-hospital-network.png");
  await capture(page, "stage6-round-metrics.png");
  await capture(page, "stage6-fedavg-vs-sentinel-comparison.png");

  await Promise.all([
    page.waitForURL(/\/federation\/experiments\/\d+$/),
    page.getByRole("link", { name: /Open experiment detail/i }).click(),
  ]);
  await expect(page.getByRole("heading", { name: /Aggregation details/i })).toBeVisible();
  await expect(page.getByText(/Model hash/i).first()).toBeVisible();
  await expect(page.getByText(/The hospital update was trustworthy/i)).toBeVisible();
  await capture(page, "stage6-experiment-round-detail.png");
  await capture(page, "stage6-ren-site-safety-fallback.png");

  await page.goto("/sentinel");
  await expect(page.getByRole("heading", { name: /Autonomous trust and site-safety network/i })).toBeVisible();
  await expect(page.getByText(/Update trust score/i).first()).toBeVisible();
  await expect(page.getByText(/Site-safety score/i).first()).toBeVisible();
  await expect(page.getByText("ABSTAIN_TO_LOCAL_FALLBACK").first()).toBeVisible();
  await capture(page, "stage6-sentinel-hospital-trust.png");
  await capture(page, "stage6-poisoning-decision-table.png");

  await Promise.all([
    page.waitForURL(/\/sentinel\/runs\/\d+$/),
    page.getByRole("link", { name: /Open latest Sentinel run trace/i }).click(),
  ]);
  await expect(page.getByRole("heading", { name: /Sentinel run #/i })).toBeVisible();
  await expect(page.getByText(/UPDATE RECEIVED/i).first()).toBeVisible();
  await expect(page.getByText(/INTEGRITY ASSESSED/i).first()).toBeVisible();
  await expect(page.getByText(/TRUST ASSESSED/i).first()).toBeVisible();
  await expect(page.getByText(/SITE SAFETY ASSESSED/i).first()).toBeVisible();
  await capture(page, "stage6-sentinel-agent-trace.png");

  await page.reload();
  await expect(page.getByRole("heading", { name: /Sentinel run #/i })).toBeVisible();

  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/federation");
  await expect(page.getByRole("heading", { name: /MedX Federation Command Center/i })).toBeVisible();
  await capture(page, "stage6-tablet-view.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/federation");
  await expect(page.getByRole("heading", { name: /MedX Federation Command Center/i })).toBeVisible();
  await capture(page, "stage6-mobile-view.png");

  await expectNoUnexpectedErrors(errors);
});
