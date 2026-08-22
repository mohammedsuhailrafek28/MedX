import path from "node:path";

if (!process.env.MEDX_E2E_RUN_ID) {
  process.env.MEDX_E2E_RUN_ID = `${Date.now()}`;
}
export const E2E_RUN_ID = process.env.MEDX_E2E_RUN_ID;
const portOffset = Number(E2E_RUN_ID) % 200;
export const E2E_API_PORT = 8000 + portOffset;
export const E2E_FRONTEND_PORT = 3000 + portOffset;
export const E2E_API_ORIGIN = `http://127.0.0.1:${E2E_API_PORT}`;
export const E2E_FRONTEND_ORIGIN = `http://127.0.0.1:${E2E_FRONTEND_PORT}`;
export const E2E_DB_PATH = path.join(process.cwd(), ".playwright", `clinical-e2e-${E2E_RUN_ID}.sqlite3`);
export const E2E_DATABASE_URL = `sqlite:///${E2E_DB_PATH.replace(/\\/g, "/")}`;
export const E2E_SCREENSHOT_DIR = path.join(process.cwd(), "artifacts", "e2e-screenshots");
