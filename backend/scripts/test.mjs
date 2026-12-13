// Vitest fails on Windows when the drive letter is typed in lowercase (c:\),
// so start it from the path as the file system spells it.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = realpathSync.native(process.cwd());
const require = createRequire(`${root}/package.json`);
const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");

const result = spawnSync(process.execPath, [vitest, "run", ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
