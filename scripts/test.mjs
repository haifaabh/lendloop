// Vitest fails on Windows when the drive letter is typed in lowercase (c:\),
// so start it from the path as the file system spells it.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";

const root = realpathSync.native(process.cwd());
const result = spawnSync(
  process.execPath,
  [`${root}/node_modules/vitest/vitest.mjs`, "run", ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit" },
);
process.exit(result.status ?? 1);
