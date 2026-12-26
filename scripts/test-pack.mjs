import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
const workspace = await mkdtemp(join(tmpdir(), "lloom-sdk-pack-"));
const consumer = join(workspace, "consumer");
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: "inherit" });

try {
  let archives = process.argv.slice(2).map(file => resolve(file));
  if (!archives.length) {
    run("pnpm", ["run", "build"]);
    for (const name of ["project", "editor", "tools", "sdk"]) {
      run("pnpm", ["--dir", `packages/${name}`, "pack", "--pack-destination", workspace]);
    }
    archives = (await readdir(workspace)).filter(name => name.endsWith(".tgz")).map(name => join(workspace, name));
  }
  await mkdir(consumer);
  await writeFile(join(consumer, "package.json"), '{"private":true}\n');
  await copyFile(join(root, "test/sdk.test.mjs"), join(consumer, "sdk.test.mjs"));
  run("npm", ["install", "--no-audit", "--no-fund", ...archives], consumer);
  run(process.execPath, ["--test", "sdk.test.mjs"], consumer);

  const dependencyTree = JSON.parse(execFileSync("npm", ["ls", "--all", "--json"], { cwd: consumer, encoding: "utf8" }));
  const versions = new Map();
  function recordVersions({ dependencies = {} }) {
    for (const [name, entry] of Object.entries(dependencies)) {
      if (name.startsWith("@lonyi/lloom-")) {
        const observed = versions.get(name) ?? new Set();
        observed.add(entry.version);
        versions.set(name, observed);
      }
      recordVersions(entry);
    }
  }
  recordVersions(dependencyTree);
  for (const [name, observed] of versions) {
    assert.equal(observed.size, 1, `${name} resolves to ${[...observed].join(", ")}`);
  }

  const checkTypes = (files, lib) => run(process.execPath, [
    tsc, "--noEmit", "--strict", "--module", "NodeNext", "--target", "ES2022", "--lib", lib, ...files,
  ], consumer);
  const mainImport = `
    import { openProject, createEditor, render } from "@lonyi/lloom-sdk";
    import { readDesignProject } from "@lonyi/lloom-sdk/project";
    const { documentOptions } = openProject("{}");
    const editor = createEditor("", { documentOptions, onChange() {} }, { zoom: 2, stateId: "" });
    const zoom: number = editor.state.zoom;
    render(editor.resolveDocument().document);
    export type Project = ReturnType<typeof readDesignProject>;
  `;
  await writeFile(join(consumer, "main.mts"), mainImport);
  await writeFile(join(consumer, "main.cts"), mainImport);
  checkTypes(["main.mts", "main.cts"], "ES2023");

  await writeFile(join(consumer, "canvas.mts"), 'export { createCanvasRenderer } from "@lonyi/lloom-sdk/canvas";');
  checkTypes(["canvas.mts"], "ES2023,DOM");

  for (const [entry, api] of [["project", "readDesignProject"], ["canvas", "createCanvasRenderer"]]) {
    const { metafile } = await build({
      stdin: { contents: `export { ${api} } from "@lonyi/lloom-sdk/${entry}";`, resolveDir: consumer },
      bundle: true, write: false, platform: "browser", format: "esm", metafile: true, absWorkingDir: consumer,
    });
    assert.ok(Object.keys(metafile.inputs).every(file =>
      !/\/@lonyi\/lloom-(core|scene|drawing|renderer-svg)\//.test(file)), `${entry} loads language or SVG code`);
  }
} finally {
  await rm(workspace, { recursive: true, force: true });
}
