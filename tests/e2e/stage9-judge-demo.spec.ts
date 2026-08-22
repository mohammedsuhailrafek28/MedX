import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { E2E_SCREENSHOT_DIR } from "./runtime";

test.describe.configure({ mode: "serial" });

const STAGE9_AFTER = path.join(E2E_SCREENSHOT_DIR, "..", "stage9", "after");

function trackBrowserErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    const errorText = request.failure()?.errorText ?? "";
    const url = request.url();
    if (url.includes("_rsc=") && errorText.includes("ERR_ABORTED")) return;
    failedRequests.push(`${request.method()} ${url} ${errorText}`);
  });
  return { consoleErrors, pageErrors, failedRequests };
}

async function capture(page: Page, filename: string) {
  mkdirSync(STAGE9_AFTER, { recursive: true });
  await page.screenshot({ path: path.join(STAGE9_AFTER, filename), fullPage: true });
}

async function expectText(page: Page, text: string | RegExp, options?: { timeout?: number }) {
  await expect(page.getByText(text).first()).toBeVisible(options);
}

async function selectPrototypeUser(page: Page, hospitalCode: string, userName: RegExp) {
  await page.getByRole("radio", { name: new RegExp(hospitalCode) }).click();
  await page.getByRole("radio", { name: userName }).click();
  await page.getByRole("button", { name: /Continue as/i }).click();
}

test("Polished guided medication workflow is finishable and product-readable", async ({ page }) => {
  test.setTimeout(480_000);
  const errors = trackBrowserErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 920 });

  await page.goto("/");
  await expectText(page, /Medicine learns/i);
  await expectText(page, /Patients stay private/i);
  await expect(page.getByRole("link", { name: /^Enter Secure Workspace Access$/i })).toBeVisible();
  await capture(page, "01-landing-hero.png");

  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: /Enter the MedX Prototype/i })).toBeVisible();
  await expectText(page, "Prototype role access - production authentication is not implemented.");
  await capture(page, "02-access-selection.png");

  await selectPrototypeUser(page, "MEDX-CHN-001", /Dr\. Anika Rao/i);
  await expect(page.getByRole("heading", { name: /Medication Safety Review/i })).toBeVisible();
  await expectText(page, /Clinical risk relationship/i);
  await expectText(page, /Not reviewed yet\. Safety findings will appear after MedX reviews this prescription/i);
  await capture(page, "03-doctor-risk-map.png");

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Agent Findings/i })).toBeVisible({ timeout: 90_000 });
  await expectText(page, /Verified trace playback from review run run_rx_/i);
  await expectText(page, /Context Agent/i);
  await expectText(page, /Safety Agent/i);
  await expectText(page, /Learning Agent/i);
  await expectText(page, /Explainability Agent/i);
  await expectText(page, /Deterministic clinical findings/i);
  await expectText(page, /Prototype federated signal/i);
  await capture(page, "04-agent-proof-timeline.png");

  await page.getByRole("button", { name: /Override and Send to Pharmacy/i }).click();
  await expect(page.getByRole("heading", { name: /Doctor Decision/i })).toBeVisible();
  await capture(page, "05-doctor-override-fork.png");
  await page.getByRole("button", { name: /Submit Override and Queue Pharmacy/i }).click();
  await expect(page.getByRole("button", { name: /Send to MEDX-CHN-001 Pharmacy/i })).toBeVisible({ timeout: 90_000 });
  await expectText(page, /Clinical prototype review/i);
  await expectText(page, "CONTINUE_WITH_OVERRIDE");
  await capture(page, "06-override-audit-receipt.png");

  await page.getByRole("button", { name: /Send to MEDX-CHN-001 Pharmacy/i }).click();
  await expect(page.getByRole("heading", { name: /Prescription sent to MEDX-CHN-001 Pharmacy/i })).toBeVisible();
  await capture(page, "07-pharmacy-handoff.png");
  await page.getByRole("button", { name: /Continue as Priya Menon/i }).click();
  await expect(page.getByRole("heading", { name: /Pharmacist Safety Net/i })).toBeVisible();
  await expectText(page, /Agent warning/i);
  await expectText(page, /Clinical prototype review/i);
  await capture(page, "08-pharmacist-context-chain.png");

  await page.getByRole("button", { name: /Hold Prescription and Record Near Miss/i }).click();
  await expect(page.getByRole("heading", { name: /Near miss recorded in MEDX-CHN-001/i })).toBeVisible({ timeout: 90_000 });
  await capture(page, "09-near-miss-handoff.png");
  await page.getByRole("button", { name: /Continue as Hospital Learning Operator/i }).click();
  await expect(page.getByRole("heading", { name: /Local Learning Evidence/i })).toBeVisible();
  await expectText(page, /Hospital-local vault/i);
  await expectText(page, /No raw patient record left the hospital/i);
  await capture(page, "10-local-evidence-vault.png");

  await page.getByRole("button", { name: /Run Private Collaboration/i }).click();
  await expect(page.getByRole("heading", { name: /Private Flower Collaboration/i })).toBeVisible({ timeout: 120_000 });
  await expectText(page, /Verified execution summary from Experiment/i, { timeout: 120_000 });
  await expectText(page, /Three hospitals train locally/i);
  await expectText(page, /Model update prepared/i);
  await expectText(page, /Model update shared/i);
  await expectText(page, /No raw patient record left the hospital/i);
  await capture(page, "11-federation-network-map.png");
  await capture(page, "12-federation-lineage-timeline.png");

  await page.getByRole("button", { name: /Continue at MEDX-ALG-003/i }).click();
  await expect(page.getByRole("heading", { name: /Continue at MEDX-ALG-003 as Dr\. Rahul Verma/i })).toBeVisible();
  await capture(page, "13-hospital-b-handoff.png");
  await page.getByRole("button", { name: /Continue as Dr\. Rahul Verma/i }).click();
  await expect(page.getByRole("heading", { name: /Hospital B Similar Pattern/i })).toBeVisible();
  await expectText(page, /Asha Iyer/i);
  await capture(page, "14-hospital-b-context.png");

  await page.getByRole("button", { name: /Evaluate Similar Medication Pattern/i }).click();
  await expect(page.getByRole("heading", { name: /Hospital B Proof Layers/i })).toBeVisible({ timeout: 90_000 });
  await expectText(page, /Layer 1: deterministic/i);
  await expectText(page, /Layer 2: federated signal/i);
  await expectText(page, /Layer 3: counterfactual/i);
  await expectText(page, /No Hospital A patient record is retrieved/i);
  await capture(page, "15-hospital-b-proof-layers.png");

  await page.getByRole("button", { name: /Evaluate Safer Alternative/i }).click();
  await expect(page.getByRole("heading", { name: /Counterfactual Candidate/i })).toBeVisible();
  await expectText(page, /Paracetamol/i);
  await capture(page, "16-hospital-b-counterfactual.png");

  await page.getByRole("button", { name: /Apply Candidate and Re-review/i }).click();
  await expect(page.getByRole("heading", { name: /Before And After Re-review/i })).toBeVisible({ timeout: 90_000 });
  await expectText(page, /Ibuprofen-specific blocking pattern removed in the backend re-review/i);
  await capture(page, "17-hospital-b-rereview.png");

  await page.getByRole("button", { name: /Continue to Sentinel Protection/i }).click();
  await expect(page.getByRole("heading", { name: /Sentinel Protection Proof/i })).toBeVisible({ timeout: 90_000 });
  await expectText(page, /Verified poisoning-scenario replay/i);
  await expectText(page, /Ordinary FedAvg/i);
  await expectText(page, "20 false negatives");
  await expectText(page, /MedX Sentinel/i);
  await expectText(page, "12 false negatives");
  await expectText(page, /8 fewer false negatives/i);
  await expectText(page, /MEDX-REN-002/i);
  await expectText(page, /QUARANTINED/i);
  await expectText(page, /Effective aggregation weight/i);
  await capture(page, "18-sentinel-quarantine-proof.png");
  await page.getByRole("button", { name: /Complete Guided Journey/i }).click();
  await expect(page.getByRole("heading", { name: /Guided MedX Journey Complete/i })).toBeVisible();
  await expectText(page, /Replay this journey/i);
  await expectText(page, /Inspect technical proof/i);
  await expectText(page, /End prototype session/i);
  await capture(page, "19-completed-journey.png");

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.getByRole("heading", { name: /Guided MedX Journey Complete/i })).toBeVisible();
  await capture(page, "21-tablet-journey.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: /Guided MedX Journey Complete/i })).toBeVisible();
  await capture(page, "22-mobile-journey.png");

  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
  expect(errors.failedRequests).toEqual([]);
});
