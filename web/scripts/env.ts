import fs from "node:fs";
/** Load web/.env.local (run scripts from web/). */
export function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    try {
      if (fs.existsSync(f)) process.loadEnvFile(f);
    } catch {}
  }
}
