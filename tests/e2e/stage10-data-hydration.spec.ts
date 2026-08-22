import { expect, test, type Page } from "@playwright/test";
import { E2E_API_ORIGIN } from "./runtime";

async function storeDoctorSession(page: Page) {
  const access = await (await page.request.get(`${E2E_API_ORIGIN}/api/v1/clinical/prototype-access`)).json();
  const hospital = access.hospitals.find((entry: { code: string }) => entry.code === "MEDX-CHN-001");
  const doctor = hospital.users.find((entry: { email: string }) => entry.email === "anika.rao@medx-demo.local");
  await page.evaluate(
    ({ hospital, doctor }) => {
      window.sessionStorage.setItem(
        "medx.stage8.prototypeAccessSession.v1",
        JSON.stringify({
          hospitalId: hospital.id,
          hospitalCode: hospital.code,
          hospitalName: hospital.name,
          userId: doctor.id,
          userName: doctor.name,
          userEmail: doctor.email,
          role: doctor.role,
          destination: "doctor-guided",
        })
      );
      window.sessionStorage.setItem("medx.stage8.guidedProgress.v2", "2");
    },
    { hospital, doctor }
  );
}

test("restored doctor session hydrates Meera and enables safety review", async ({ page }) => {
  await page.goto("/demo");
  await storeDoctorSession(page);
  await page.goto("/demo?stage=hospital-a-doctor");

  await expect(page.getByRole("heading", { name: /Medication Safety Review/i })).toBeVisible();
  await expect(page.getByText("Meera Krishnan, age 68", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText("Chronic kidney disease, Hypertension", { exact: true })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^#\d+ \| DRAFT$/ })).toBeVisible();
  await expect(page.getByText("Loading Meera")).toHaveCount(0);
  await expect(page.getByText("Creating guided draft")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Run MedX Safety Review/i })).toBeEnabled();

  await page.getByText("View technical proof").last().click();
  await expect(page.getByText("Clinical context hydrated from public APIs")).toBeVisible();
  await expect(page.getByText(/Complete backend payload/i)).toBeVisible();
});
