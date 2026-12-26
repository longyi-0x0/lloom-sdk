import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
const workspace = await mkdtemp(join(tmpdir(), "lloom-sdk-pack-"));
const consumer = join(workspace, "consumer");
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: "inherit" });

try {
  run("pnpm", ["run", "build"]);
  for (const name of ["project", "editor", "tools", "sdk"]) {
    run("pnpm", ["--dir", `packages/${name}`, "pack", "--pack-destination", workspace]);
  }
  const archives = (await readdir(workspace)).filter(name => name.endsWith(".tgz")).map(name => join(workspace, name));
  await mkdir(consumer);
  await writeFile(join(consumer, "package.json"), '{"private":true}\n');
  await copyFile(join(root, "test/sdk.test.mjs"), join(consumer, "sdk.test.mjs"));
  run("npm", ["install", "--no-audit", "--no-fund", ...archives], consumer);
  run(process.execPath, ["--test", "sdk.test.mjs"], consumer);

  const checkTypes = (files, lib) => run(process.execPath, [
    tsc, "--noEmit", "--strict", "--module", "NodeNext", "--target", "ES2022", "--lib", lib, ...files,
  ], consumer);
  const mainImport = 'import { readDesignProject } from "@lonyi/lloom-sdk"; export type Project = ReturnType<typeof readDesignProject>;';
  await writeFile(join(consumer, "main.mts"), mainImport);
  await writeFile(join(consumer, "main.cts"), mainImport);
  checkTypes(["main.mts", "main.cts"], "ES2023");

  await writeFile(join(consumer, "canvas.mts"), 'export { createCanvasRenderer } from "@lonyi/lloom-sdk/canvas";');
  checkTypes(["canvas.mts"], "ES2023,DOM");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
