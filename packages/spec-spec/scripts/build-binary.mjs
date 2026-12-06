// Builds build/spec-spec: one executable file that needs no Node installed.
// It bundles the tool into one script and puts it inside a copy of the Node
// binary that runs this script (a Node "single executable application").

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const pkg = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(pkg, "build");
const { version } = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
const run = (command, args) => execFileSync(command, args, { cwd: pkg, stdio: "inherit" });

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const script = join(out, "spec-spec.cjs");
await build({
  entryPoints: [join(pkg, "src", "cli.ts")],
  outfile: script,
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  minifySyntax: true,
  define: { SPEC_SPEC_VERSION: JSON.stringify(version), "import.meta.url": '"file:///"' },
});

const blob = join(out, "spec-spec.blob");
const config = join(out, "sea-config.json");
writeFileSync(config, JSON.stringify({ main: script, output: blob, disableExperimentalSEAWarning: true }));
run(process.execPath, ["--experimental-sea-config", config]);

const binary = join(out, process.platform === "win32" ? "spec-spec.exe" : "spec-spec");
copyFileSync(process.execPath, binary);
chmodSync(binary, 0o755);
if (process.platform === "darwin") run("codesign", ["--remove-signature", binary]);

const postject = join(dirname(fileURLToPath(import.meta.resolve("postject"))), "cli.js");
run(process.execPath, [
  postject, binary, "NODE_SEA_BLOB", blob,
  "--sentinel-fuse", "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2",
  ...(process.platform === "darwin" ? ["--macho-segment-name", "NODE_SEA"] : []),
]);
if (process.platform === "darwin") run("codesign", ["--sign", "-", binary]);

for (const file of [script, blob, config]) rmSync(file);
console.log(`built ${binary}`);
