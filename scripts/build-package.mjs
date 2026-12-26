import { execFileSync } from "node:child_process";
import { copyFile, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
await rm("dist", { recursive: true, force: true });
execFileSync(process.execPath, [tsc, "-p", "tsconfig.json"], { stdio: "inherit" });

const license = new URL("../LICENSE", import.meta.url);
const banner = { js: "/*! lloom\n" + (await readFile(license, "utf8")).trimEnd() + "\n*/" };
const settings = {
  bundle: true,
  packages: "external",
  platform: "neutral",
  target: "es2022",
  banner,
};
const entries = process.argv.slice(2);
if (!entries.length) entries.push("index");
await Promise.all([
  ...entries.flatMap(entry => [
    build({ ...settings, entryPoints: [`src/${entry}.ts`], format: "cjs", outfile: `dist/${entry}.cjs` }),
    build({ ...settings, entryPoints: [`src/${entry}.ts`], format: "esm", outfile: `dist/${entry}.js` }),
  ]),
  copyFile(license, "LICENSE"),
]);
