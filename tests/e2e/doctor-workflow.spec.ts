import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { E2E_SCREENSHOT_DIR } from "./runtime";

test.describe.configure({ mode: "serial" });

function trackBrowserErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  return { consoleErrors, pageErrors };
}

async function expectNoUnexpectedErrors(
  errors: { consoleErrors: string[]; pageErrors: string[] },
  options?: { allow404Count?: number }
) {
  const allowed404Count = options?.allow404Count ?? 0;
  const filteredConsoleErrors = [...errors.consoleErrors];
  let remainingAllowed404s = allowed404Count;
  const unexpectedConsoleErrors = filteredConsoleErrors.filter((message) => {
    if (remainingAllowed404s > 0 && /Failed to load resource: the server responded with a status of 404/i.test(message)) {
      remainingAllowed404s -= 1;
      return false;
    }
    return true;
  });
  expect(unexpectedConsoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
}

async function capture(page: Page, filename: string) {
  mkdirSync(E2E_SCREENSHOT_DIR, { recursive: true });
  try {
    await page.screenshot({
      path: path.join(E2E_SCREENSHOT_DIR, filename),
      fullPage: true,
    });
  } catch {
    await page.screenshot({
      path: path.join(E2E_SCREENSHOT_DIR, filename),
      fullPage: false,
    });
  }
}

async function confirmPharmacyAction(page: Page) {
  await page.getByRole("button", { name: /^Confirm$/i }).click();
}

async function gotoRoute(page: Page, pathName: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.goto(pathName);
    const notFound = page.getByRole("heading", { name: "404" });
    if (!(await notFound.isVisible().catch(() => false))) {
      return;
    }
    await page.waitForTimeout(1000);
  }
}

function currentPrescriptionId(page: Page) {
  const match = page.url().match(/\/doctor\/prescriptions\/(\d+)/);
  expect(match).toBeTruthy();
  return Number(match?.[1]);
}

test("Meera happy-path journey works in the browser without configured doctor id", async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await gotoRoute(page, "/doctor");
  await expect(page.getByRole("heading", { name: /Welcome back, Dr. Anika Rao/i })).toBeVisible();
  await expect(page.getByRole("main").getByText("MedX Apollo Clinical Sandbox")).toBeVisible();
  await capture(page, "doctor-dashboard.png");

  await Promise.all([
    page.waitForURL(/\/doctor\/patients$/),
    page.getByRole("navigation", { name: "Doctor modules" }).getByRole("link", { name: "Patients", exact: true }).click(),
  ]);
  await expect(page.getByRole("heading", { name: /Seeded prototype patients/i })).toBeVisible();
  await Promise.all([page.waitForURL(/\/doctor\/patients\/\d+$/), page.getByRole("link", { name: /Meera Krishnan/i }).click()]);
  await expect(page.getByText(/Chronic kidney disease requires closer medication review/i)).toBeVisible();
  await expect(page.getByText(/Active warfarin use increases interaction sensitivity/i)).toBeVisible();
  await capture(page, "meera-patient-record.png");

  await page.getByRole("button", { name: /Create prescription/i }).click();
  await expect(page).toHaveURL(/\/doctor\/prescriptions\/\d+$/);
  await page.getByLabel("Medication").last().selectOption({ label: "Ibuprofen (400 mg)" });
  await page.getByLabel("Dose").last().fill("400");
  await page.getByLabel("Unit").last().fill("mg");
  await page.getByLabel("Route").last().fill("Oral");
  await page.getByLabel("Frequency").last().fill("Every 8 hours");
  await page.getByLabel("Duration").last().fill("5 days");
  await page.getByLabel("Instructions").last().fill("Browser audit ibuprofen order.");
  await page.getByRole("button", { name: /^Save item$/i }).last().click();

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Ibuprofen may increase bleeding risk with warfarin/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Ibuprofen may increase renal risk in chronic kidney disease/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Recent renal confirmation is missing/i })).toBeVisible();
  await page.getByRole("button", { name: /^Proof$/i }).first().click();
  await page.getByRole("button", { name: /Raw payload/i }).click();
  await expect(page.getByText(/simulated_federated_prototype/i).first()).toBeVisible();
  await capture(page, "meera-unsafe-ibuprofen-review.png");
  await page.getByRole("button", { name: /Close/i }).click();

  const firstTraceHref = await page.getByRole("link", { name: /Open Agent Trace/i }).first().getAttribute("href");
  expect(firstTraceHref).toBeTruthy();
  await page.getByRole("link", { name: /Open Agent Trace/i }).first().click();
  await expect(page).toHaveURL(/\/agent-trace\?runId=/);
  await expect(page.getByRole("button", { name: /initial_safety_agent .*initial safety assessment completed/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /context_agent .*context/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /learning_agent .*federated evidence retrieved/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /final_safety_agent .*final safety assessment completed/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /explainability_agent .*explainability/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /agent_orchestrator .*orchestration completed/i }).first()).toBeVisible();
  await capture(page, "agent-trace.png");

  await page.goBack();
  await expect(page).toHaveURL(/\/doctor\/prescriptions\/\d+$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Meera Krishnan/i })).toBeVisible();

  await page.getByRole("button", { name: /Modify prescription/i }).click();
  await page.getByRole("button", { name: /^Edit$/i }).first().click();
  await page.getByLabel("Medication").first().selectOption({ label: "Paracetamol (500 mg)" });
  await page.getByLabel("Dose").first().fill("500");
  await page.getByLabel("Frequency").first().fill("Every 6 hours");
  await page.getByLabel("Duration").first().fill("3 days");
  await page.getByLabel("Instructions").first().fill("Switched to paracetamol after review.");
  await page.getByRole("button", { name: /^Save item$/i }).first().click();

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Recent renal confirmation is missing/i })).toBeVisible();
  await expect(page.getByText("RESOLVED", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeEnabled();
  await capture(page, "meera-clean-re-review.png");

  const secondTraceHref = await page.getByRole("link", { name: /Open Agent Trace/i }).first().getAttribute("href");
  expect(secondTraceHref).toBeTruthy();
  expect(secondTraceHref).not.toEqual(firstTraceHref);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Finalise prescription/i }).click();
  await expect(page.getByRole("button", { name: /Prescription finalised/i })).toBeVisible();
  await capture(page, "finalised-prescription.png");
  await expect(page.getByRole("button", { name: /^Edit$/i }).first()).toBeDisabled();
  await expect(page.getByRole("button", { name: /^Save item$/i }).last()).toBeDisabled();

  await expectNoUnexpectedErrors(errors);
});

test("Arjun allergy override journey and error states work in the browser", async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await gotoRoute(page, "/doctor/patients");
  await Promise.all([page.waitForURL(/\/doctor\/patients\/\d+$/), page.getByRole("link", { name: /Arjun Patel/i }).click()]);
  await expect(page.getByText(/Recorded amoxicillin allergy is visible in the chart/i)).toBeVisible();

  await page.getByRole("button", { name: /Create prescription/i }).click();
  await page.getByLabel("Medication").last().selectOption({ label: "Amoxicillin (500 mg)" });
  await page.getByLabel("Dose").last().fill("500");
  await page.getByLabel("Unit").last().fill("mg");
  await page.getByLabel("Route").last().fill("Oral");
  await page.getByLabel("Frequency").last().fill("Three times daily");
  await page.getByLabel("Duration").last().fill("5 days");
  await page.getByLabel("Instructions").last().fill("Browser audit amoxicillin order.");
  await page.getByRole("button", { name: /^Save item$/i }).last().click();
  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();

  await expect(page.getByText(/Recorded amoxicillin allergy/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeDisabled();
  await capture(page, "arjun-critical-allergy-alert.png");

  await page.getByRole("button", { name: /^Review$/i }).first().click();
  await page.getByRole("button", { name: /Accept recommendation/i }).click();
  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeDisabled();

  await page.getByRole("button", { name: /^Review$/i }).first().click();
  await page.getByRole("button", { name: /Override with reason/i }).click();
  const confirmOverride = page.getByRole("button", { name: /Confirm override/i });
  await expect(confirmOverride).toBeDisabled();
  await page.getByLabel("Reason code").fill("prototype_override");
  await expect(confirmOverride).toBeDisabled();
  await page.getByLabel("Reason text").fill("Clinician reviewed the allergy risk and is using the prototype override path.");
  await expect(confirmOverride).toBeEnabled();
  await capture(page, "override-confirmation.png");
  await confirmOverride.click();

  await expect(page.getByText("OVERRIDDEN", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeEnabled();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Finalise prescription/i }).click();
  await expect(page.getByRole("button", { name: /Prescription finalised/i })).toBeVisible();

  await gotoRoute(page, "/doctor/patients/999999");
  await expect(page.getByRole("heading", { name: /Patient record unavailable|Patient not found/i })).toBeVisible();
  await gotoRoute(page, "/doctor/prescriptions/999999");
  await expect(page.getByRole("heading", { name: /Prescription workspace unavailable|Prescription not found/i })).toBeVisible();

  await expectNoUnexpectedErrors(errors, { allow404Count: 2 });
});

test("Meera renal evidence flow works through the browser", async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await gotoRoute(page, "/doctor/patients");
  await Promise.all([page.waitForURL(/\/doctor\/patients\/\d+$/), page.getByRole("link", { name: /Meera Krishnan/i }).click()]);
  await page.getByRole("button", { name: /Create prescription/i }).click();
  await expect(page).toHaveURL(/\/doctor\/prescriptions\/\d+$/);

  await page.getByLabel("Medication").last().selectOption({ label: "Ibuprofen (400 mg)" });
  await page.getByLabel("Dose").last().fill("400");
  await page.getByLabel("Unit").last().fill("mg");
  await page.getByLabel("Route").last().fill("Oral");
  await page.getByLabel("Frequency").last().fill("Every 8 hours");
  await page.getByLabel("Duration").last().fill("5 days");
  await page.getByLabel("Instructions").last().fill("Browser audit renal evidence workflow.");
  await page.getByRole("button", { name: /^Save item$/i }).last().click();

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Recent renal confirmation is missing/i })).toBeVisible();

  const staleTraceHref = await page.getByRole("link", { name: /Open Agent Trace/i }).first().getAttribute("href");
  expect(staleTraceHref).toBeTruthy();

  await page.getByRole("button", { name: /Provide missing evidence/i }).first().click();
  await expect(page.getByText(/This form records simulated prototype evidence only/i)).toBeVisible();
  await page.getByLabel(/eGFR value/i).fill("44 mL/min/1.73m2");
  await page.getByLabel(/Prototype note/i).fill("Browser-provided simulated renal evidence.");
  await page.getByRole("button", { name: /Record prototype renal evidence/i }).click();

  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeDisabled();
  await expect(page.getByRole("link", { name: /Open Agent Trace/i })).toHaveCount(0);
  await page.getByRole("link", { name: /Open patient record/i }).click();
  await expect(page.getByText(/eGFR: 44 mL\/min\/1\.73m2 \(recent\)/i)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/doctor\/prescriptions\/\d+$/);

  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();
  await expect(page.getByRole("heading", { name: /Ibuprofen may increase bleeding risk with warfarin/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Ibuprofen may increase renal risk in chronic kidney disease/i })).toBeVisible();
  await expect(page.getByText(/Provide missing evidence and repeat the review/i)).toHaveCount(0);
  await expect(page.getByText(/Resolve or override every high-severity blocking alert/i)).toBeVisible();

  const refreshedTraceHref = await page.getByRole("link", { name: /Open Agent Trace/i }).first().getAttribute("href");
  expect(refreshedTraceHref).toBeTruthy();
  expect(refreshedTraceHref).not.toEqual(staleTraceHref);

  await expectNoUnexpectedErrors(errors);
});

test("Pharmacist can approve, ready, and dispense a routine safe prescription", async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await gotoRoute(page, "/doctor/patients");
  await Promise.all([page.waitForURL(/\/doctor\/patients\/\d+$/), page.getByRole("link", { name: /Arjun Patel/i }).click()]);
  await page.getByRole("button", { name: /Create prescription/i }).click();
  await expect(page).toHaveURL(/\/doctor\/prescriptions\/\d+$/);

  await page.getByLabel("Medication").last().selectOption({ label: "Paracetamol (500 mg)" });
  await page.getByLabel("Dose").last().fill("500");
  await page.getByLabel("Unit").last().fill("mg");
  await page.getByLabel("Route").last().fill("Oral");
  await page.getByLabel("Frequency").last().fill("Every 6 hours");
  await page.getByLabel("Duration").last().fill("3 days");
  await page.getByLabel("Instructions").last().fill("Routine Stage 3 pharmacy approval test.");
  await page.getByRole("button", { name: /^Save item$/i }).last().click();
  await page.getByRole("button", { name: /Run MedX Safety Review/i }).click();

  const prescriptionId = currentPrescriptionId(page);
  await expect(page.getByRole("button", { name: /Finalise prescription/i })).toBeEnabled();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Finalise prescription/i }).click();
  await expect(page.getByRole("button", { name: /Prescription finalised/i })).toBeVisible();

  await gotoRoute(page, "/pharmacist/queue");
  const queueLink = page.getByRole("link").filter({ hasText: `Prescription #${prescriptionId}` }).first();
  await expect(queueLink).toBeVisible();
  await queueLink.click();

  await expect(page.getByRole("heading", { name: /Arjun Patel/i })).toBeVisible();
  await page.getByRole("button", { name: /Start review/i }).click();
  await expect(page.getByText("ACTIVE", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /^Approve$/i }).click();
  await confirmPharmacyAction(page);
  await expect(page.getByText("APPROVED", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /Mark ready to dispense/i }).click();
  await confirmPharmacyAction(page);
  await expect(page.getByText("READY_TO_DISPENSE", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /Mark dispensed/i }).click();
  await confirmPharmacyAction(page);
  await expect(page.getByText("DISPENSED", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Recent activity", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/LOW_VALUE_ALERT|Local learning evidence|No interventions, near misses, or local learning evidence recorded yet\./i).first()
  ).toBeVisible();
  await capture(page, "pharmacist-routine-dispense.png");

  await expectNoUnexpectedErrors(errors);
});

test("Dangerous Meera override flows into pharmacist hold, near miss, modification request, and learning evidence", async ({ page }) => {
  const errors = trackBrowserErrors(page);

  await gotoRoute(page, "/pharmacist/queue");
  const queueLink = page
    .getByRole("link")
    .filter({ hasText: /Meera Krishnan/ })
    .filter({ hasText: /Doctor override/i })
    .filter({ hasText: /CREATED/i })
    .first();
  await expect(queueLink).toBeVisible();
  await expect(queueLink.getByText("HIGH", { exact: true }).first()).toBeVisible();
  await expect(queueLink.getByText(/Doctor override/i).first()).toBeVisible();
  await queueLink.click();

  await expect(page.getByText(/High-risk override acknowledgement required/i)).toBeVisible();
  await page.getByRole("button", { name: /Start review/i }).click();
  await page.getByRole("button", { name: /Hold prescription/i }).click();
  await confirmPharmacyAction(page);
  await expect(page.getByText("HELD", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /Record near miss/i }).click();
  await expect(page.getByText(/Potential harm prevented before dispensing/i)).toBeVisible();
  await confirmPharmacyAction(page);
  await page.getByRole("button", { name: /Start review/i }).click();
  await expect(page.getByText("ACTIVE", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /Request modification/i }).click();
  await confirmPharmacyAction(page);
  await expect(page.getByText("MODIFICATION_REQUESTED", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Pharmacist blocked unsafe ibuprofen order|Renal or medication-safety concern/i).first()).toBeVisible();
  await expect(page.getByText(/PREVENTED_HARMFUL_PATTERN|UNRESOLVED_EVENT/i).first()).toBeVisible();
  await capture(page, "pharmacist-dangerous-override-near-miss.png");

  await expectNoUnexpectedErrors(errors);
});
