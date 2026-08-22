import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { E2E_DATABASE_URL, E2E_DB_PATH, E2E_SCREENSHOT_DIR } from "./runtime";

function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env,
    encoding: "utf-8",
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed.\n${result.stdout}\n${result.stderr}`);
  }
}

export default async function globalSetup() {
  mkdirSync(path.dirname(E2E_DB_PATH), { recursive: true });
  mkdirSync(E2E_SCREENSHOT_DIR, { recursive: true });
  rmSync(E2E_DB_PATH, { force: true });

  const env = {
    ...process.env,
    DATABASE_URL: E2E_DATABASE_URL,
  };

  run("python", ["-m", "alembic", "upgrade", "head"], env);
  run("python", ["scripts/seed_medx_clinical_demo.py"], env);
  run("python", ["scripts/seed_medx_clinical_demo.py"], env);
}
