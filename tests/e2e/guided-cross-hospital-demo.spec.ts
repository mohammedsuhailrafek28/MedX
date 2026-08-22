import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { E2E_API_ORIGIN, E2E_SCREENSHOT_DIR } from "./runtime";

test.describe.configure({ mode: "serial" });

const STAGE82_SCREENSHOTS = path.join(E2E_SCREENSHOT_DIR, "stage8-2");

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
  mkdirSync(STAGE82_SCREENSHOTS, { recursive: true });
  await page.screenshot({
    path: path.join(STAGE82_SCREENSHOTS, filename),
    fullPage: true,
  });
}

async function expectVisibleText(page: Page, text: string | RegExp, options?: { timeout?: number }) {
  await expect(page.getByText(text).first()).toBeVisible(options);
}

async function selectPrototypeUser(page: Page, hospitalCode: string, userName: RegExp) {
  await page.getByRole("radio", { name: new RegExp(hospitalCode) }).click();
  await page.getByRole("radio", { name: userName }).click();
  await page.getByRole("button", { name: /Continue as/i }).click();
}

// Regression setup for the Stage 9.1 counterfactual item-targeting defect:
// seeds Asha Iyer's Hospital B prescription with an unrelated medication item
// ordered BEFORE the ibuprofen item, so the guided journey's existing-prescription
// lookup ("existing_prescriptions.includes Ibuprofen") reuses this multi-item
// prescription instead of creating a fresh single-item one. Under the old
// first-item heuristic this would cause "Apply Candidate and Re-review" to
// mutate the unrelated item and leave ibuprofen untouched.
async function seedAshaMultiItemHospitalBPrescription(page: Page) {
  const access = await page.request.get(`${E2E_API_ORIGIN}/api/v1/clinical/prototype-access`);
  const accessBody = await access.json();
  const rahul = accessBody.hospitals
    .flatMap((hospital: { users: { id: number; email: string }[] }) => hospital.users)
    .find((user: { email: string }) => user.email === "rahul.verma@medx-demo.local");
  const headers = { "X-Doctor-Id": String(rahul.id) };

  const patientsResponse = await page.request.get(`${E2E_API_ORIGIN}/api/v1/clinical/patients`, { headers });
  const patients = await patientsResponse.json();
  const asha = patients.find((patient: { name: string }) => patient.name === "Asha Iyer");

  const medicationsResponse = await page.request.get(`${E2E_API_ORIGIN}/api/v1/clinical/medications`, { headers });
  const medications = await medicationsResponse.json();
  const amoxicillin = medications.find((medication: { generic_name: string }) => medication.generic_name === "Amoxicillin");
  const ibuprofen = medications.find((medication: { generic_name: string }) => medication.generic_name === "Ibuprofen");

  const prescriptionResponse = await page.request.post(`${E2E_API_ORIGIN}/api/v1/clinical/prescriptions`, {
    headers,
    data: { patient_id: asha.id, clinical_notes: "Stage 9.1 multi-item counterfactual regression setup." },
  });
  const prescription = await prescriptionResponse.json();

  await page.request.post(`${E2E_API_ORIGIN}/api/v1/clinical/prescriptions/${prescription.id}/items`, {
    headers,
    data: {
      medication_id: amoxicillin.id,
      dose: "500",
      unit: "mg",
      frequency: "Every 8 hours",
      duration: "5 days",
      route: "Oral",
      instructions: "Stage 9.1 regression: unrelated item ordered before ibuprofen.",
    },
  });
  await page.request.post(`${E2E_API_ORIGIN}/api/v1/clinical/prescriptions/${prescription.id}/items`, {
    headers,
    data: {
      medication_id: ibuprofen.id,
      dose: "400",
      unit: "mg",
      frequency: "Every 8 hours",
      duration: "5 days",
      route: "Oral",
      instructions: "Stage 9.1 regression: Hospital B ibuprofen order.",
    },
  });
}

test("Guided medication safety workflow is finishable and visibly truthful", async ({ page }) => {
  test.setTimeout(420_000);
  const errors = trackBrowserErrors(page);
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  await seedAshaMultiItemHospitalBPrescription(page);

  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: /Enter the MedX Prototype/i })).toBeVisible();
  await expectVisibleText(page, "Prototype role access - production authentication is not implemented.");
  await expect(page.getByRole("button", { name: /Select hospital and staff/i })).toBeDisabled();
  await capture(page, "01-access-required.png");

  await selectPrototypeUser(page, "MEDX-CHN-001", /Dr\. Anika Rao/i);
  await expect(page.getByRole("heading", { name: /Medication Safety Review/i })).toBeVisible();
  await expectVisibleText(page, /MEDX-CHN-001/i);
  await expectVisibleText(page, /Dr\. Anika Rao/i);
  await expectVisibleText(page, /Prototype role access/i);
  await expectVisibleText(page, /Not reviewed yet\. Safety findings will appear after MedX reviews this prescription/i);
  await expect(page.getByText(/0 deterministic findings/i)).not.toBeVisible();
  await expectVisibleText(page, /Meera Krishnan/i);
  await expectVisibleText(page, /CKD/i);
  await expectVisibleText(page, /Warfarin/i);
  await expectVisibleText(page, /Ibuprofen/i);
  await capture(page, "02-hospital-a-not-reviewed.png");

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Agent Findings/i })).toBeVisible({ timeout: 90_000 });
  await expectVisibleText(page, /Verified trace playback from review run run_rx_/i);
  await expectVisibleText(page, /Safety Agent/i);
  await expectVisibleText(page, /Context Agent/i);
  await expectVisibleText(page, /Learning Agent/i);
  await expectVisibleText(page, /Final Safety Agent/i);
  await expectVisibleText(page, /Explainability Agent/i);
  await expectVisibleText(page, /Ibuprofen may increase bleeding risk with warfarin/i);
  await expectVisibleText(page, /Ibuprofen may increase renal risk in chronic kidney disease/i);
  await expectVisibleText(page, /Deterministic clinical findings/i);
  await expectVisibleText(page, /simulated_federated_prototype/i);
  await expectVisibleText(page, /Candidate alternative for clinician review: Paracetamol/i);
  await capture(page, "03-doctor-agent-proof.png");

  await page.getByRole("button", { name: /Override and Send to Pharmacy/i }).click();
  await expect(page.getByRole("heading", { name: /Doctor Decision/i })).toBeVisible();
  await expect(page.getByLabel(/Override reason required/i)).toContainText(/Clinical prototype review/i);
  await page.getByRole("button", { name: /Submit Override and Queue Pharmacy/i }).click();
  await expect(page.getByRole("button", { name: /Send to MEDX-CHN-001 Pharmacy/i })).toBeVisible({ timeout: 90_000 });
  await expectVisibleText(page, "Dr. Anika Rao");
  await expectVisibleText(page, "CONTINUE_WITH_OVERRIDE");
  await expectVisibleText(page, /Prescription status/i);
  await capture(page, "04-doctor-override-audit-visible.png");

  await page.getByRole("button", { name: /Send to MEDX-CHN-001 Pharmacy/i }).click();
  await expect(page.getByRole("heading", { name: /Prescription sent to MEDX-CHN-001 Pharmacy/i })).toBeVisible();
  await page.getByRole("button", { name: /Continue as Priya Menon/i }).click();
  await expect(page.getByRole("heading", { name: /Pharmacist Safety Net/i })).toBeVisible();
  await expectVisibleText(page, /MEDX-CHN-001/i);
  await expectVisibleText(page, /Priya Menon/i);
  await expectVisibleText(page, /Prototype role access/i);
  await expectVisibleText(page, /Meera Krishnan/i);
  await expectVisibleText(page, /Ibuprofen/i);
  await expectVisibleText(page, /warfarin/i);
  await expectVisibleText(page, /Clinical prototype review/i);
  await expectVisibleText(page, /Review #/i);
  await capture(page, "05-pharmacist-safety-net.png");

  await page.getByRole("button", { name: /Hold Prescription and Record Near Miss/i }).click();
  await expect(page.getByRole("heading", { name: /Near miss recorded in MEDX-CHN-001/i })).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: /Continue as Hospital Learning Operator/i }).click();
  await expect(page.getByRole("heading", { name: /Local Learning Evidence/i })).toBeVisible();
  await expectVisibleText(page, /Evidence ID/i);
  await expectVisibleText(page, /Lineage status/i);
  await expectVisibleText(page, /Patient identifiers/i);
  await expectVisibleText(page, /Excluded/i);
  await capture(page, "06-local-learning-evidence.png");

  await page.getByRole("button", { name: /Run Private Collaboration/i }).click();
  await expect(page.getByRole("heading", { name: /Private Flower Collaboration/i })).toBeVisible({ timeout: 120_000 });
  await expectVisibleText(page, /Verified execution summary from Experiment/i, { timeout: 120_000 });
  await expectVisibleText(page, /Local evidence included/i);
  await expectVisibleText(page, /Dataset manifest updated/i);
  await expectVisibleText(page, /Hospital-local training completed/i);
  await expectVisibleText(page, /Model update shared/i);
  await expectVisibleText(page, /Flower aggregation completed/i);
  await expectVisibleText(page, /Global model version available/i);
  await expectVisibleText(page, /No raw patient record left the hospital/i);
  await capture(page, "07-federation-lineage.png");

  await page.getByRole("button", { name: /Continue at MEDX-ALG-003/i }).click();
  await expect(page.getByRole("heading", { name: /Continue at MEDX-ALG-003 as Dr\. Rahul Verma/i })).toBeVisible();
  await page.getByRole("button", { name: /Continue as Dr\. Rahul Verma/i }).click();
  await expect(page.getByRole("heading", { name: /Hospital B Similar Pattern/i })).toBeVisible();
  await expectVisibleText(page, /Asha Iyer/i);
  await capture(page, "08-hospital-b-context.png");

  await page.getByRole("button", { name: /Evaluate Similar Medication Pattern/i }).click();
  await expect(page.getByRole("heading", { name: /Hospital B Proof Layers/i })).toBeVisible({ timeout: 90_000 });
  await expectVisibleText(page, /Local deterministic safety finding/i);
  await expectVisibleText(page, /Prototype federated risk signal/i);
  await expectVisibleText(page, /Trace provenance/i);
  await capture(page, "09-hospital-b-proof-layers.png");

  await page.getByRole("button", { name: /Evaluate Safer Alternative/i }).click();
  await expect(page.getByRole("heading", { name: /Counterfactual Candidate/i })).toBeVisible();
  await expectVisibleText(page, /Candidate alternative for clinician review/i);
  await expectVisibleText(page, /Paracetamol/i);
  await capture(page, "10-hospital-b-counterfactual.png");

  await page.getByRole("button", { name: /Apply Candidate and Re-review/i }).click();
  await expect(page.getByRole("heading", { name: /Before And After Re-review/i })).toBeVisible({ timeout: 90_000 });

  // Scope the ibuprofen-specific finding checks to their own panel so this proves the
  // actual before/after semantic difference, not just the presence of generic success text.
  const beforeCandidatePanel = page.getByRole("heading", { name: "Before candidate", exact: true }).locator("..");
  const afterCandidatePanel = page.getByRole("heading", { name: "After candidate", exact: true }).locator("..");

  const bleedingRiskTitle = "Ibuprofen may increase bleeding risk with warfarin";
  const renalRiskTitle = "Ibuprofen may increase renal risk in chronic kidney disease";

  await expect(beforeCandidatePanel.getByText(bleedingRiskTitle, { exact: true })).toBeVisible();
  await expect(beforeCandidatePanel.getByText(renalRiskTitle, { exact: true })).toBeVisible();

  await expect(afterCandidatePanel.getByText(bleedingRiskTitle, { exact: true })).toHaveCount(0);
  await expect(afterCandidatePanel.getByText(renalRiskTitle, { exact: true })).toHaveCount(0);
  await expect(afterCandidatePanel.getByText(/Ibuprofen-specific blocking pattern removed in the backend re-review/i)).toBeVisible();

  await capture(page, "11-hospital-b-rereview.png");

  await page.getByRole("button", { name: /Continue to Sentinel Protection/i }).click();
  await expect(page.getByRole("heading", { name: /Sentinel Protection Proof/i })).toBeVisible({ timeout: 90_000 });
  await expectVisibleText(page, /Verified poisoning-scenario replay/i);
  await expectVisibleText(page, /Ordinary FedAvg/i);
  await expectVisibleText(page, "20 false negatives");
  await expectVisibleText(page, /MedX Sentinel/i);
  await expectVisibleText(page, "12 false negatives");
  await expectVisibleText(page, /8 fewer false negatives/i);
  await expectVisibleText(page, /MEDX-REN-002/i);
  await expectVisibleText(page, /QUARANTINED/i);
  await expectVisibleText(page, "0");
  await capture(page, "12-sentinel-proof.png");

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.getByRole("heading", { name: /Sentinel Protection Proof/i })).toBeVisible();
  await capture(page, "14-tablet-progress.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: /Sentinel Protection Proof/i })).toBeVisible();
  await capture(page, "15-mobile-progress.png");

  await expectNoUnexpectedErrors(errors);
});
