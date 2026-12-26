import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as sdk from "@lonyi/lloom-sdk";
import { createCanvasRenderer } from "@lonyi/lloom-sdk/canvas";
import { findProjectConfig } from "@lonyi/lloom-project/node";

const require = createRequire(import.meta.url);
const implementations = { ESM: sdk, CommonJS: require("@lonyi/lloom-sdk") };
const config = '{"name":"Demo","platforms":{"Web":{"surface":{"width":320,"height":200}}}}';
const source = '@page("Home") @viewport("Web") region Home { layer Main { rect Card (12,12,80,40) } }';

for (const [format, api] of Object.entries(implementations)) {
  test(`${format} renders a project viewport through the SDK`, () => {
    const { EditorSession, core, scene, drawing, svg, readDesignProject, projectSizeResolver } = api;
    const { platforms } = readDesignProject(config);
    const options = { resolveRegionSize: projectSizeResolver(platforms) };
    const editor = new EditorSession(source, { onChange() {}, documentOptions: options }, {});
    const { document } = editor.resolveDocument();
    assert.equal(document.id, core.readDocument(source, "Home", options).id);
    assert.deepEqual([document.width, document.height], [320, 200]);
    const commands = drawing.compileDrawing(scene.compileScene(document));
    assert.match(svg.renderDrawingSvg(commands), /viewBox="0 0 320 200"/);
  });

  test(`${format} opens a project, edits and renders a document with the SDK helpers`, () => {
    const { project, documentOptions } = api.openProject(config);
    const session = api.createEditor(source, { onChange() {}, documentOptions });
    assert.equal(project.name, "Demo");
    assert.match(api.render(session.resolveDocument().document).markup, /viewBox="0 0 320 200"/);
  });
}

test("each SDK subpath works in ESM and CommonJS", async () => {
  const entries = {
    lang: "readDocument", scene: "compileScene", drawing: "compileDrawing", svg: "renderPlan",
    canvas: "createCanvasRenderer", editor: "EditorSession", project: "readDesignProject", tools: "ToolRegistry",
  };
  for (const [entry, api] of Object.entries(entries)) {
    const name = `@lonyi/lloom-sdk/${entry}`;
    assert.equal(typeof (await import(name))[api], "function");
    assert.equal(typeof require(name)[api], "function");
  }
  assert.equal(typeof createCanvasRenderer, "function");
});

test("tool registry dispatches standard definitions and rejects duplicate and unknown names", async () => {
  const registry = new sdk.ToolRegistry();
  const render = sdk.toolDefinitions.render;
  const result = { markup: "<svg/>", width: 2, height: 1 };
  registry.register(render, async input => {
    assert.equal(input.file, "example.lloom");
    return result;
  });
  assert.deepEqual(registry.list(), [render]);
  assert.deepEqual(await registry.invoke(render.name, { file: "example.lloom" }), result);
  assert.throws(() => registry.register(render, () => result), /already registered/);
  await assert.rejects(registry.invoke(sdk.toolDefinitions.check.name, {}), /Unknown tool/);
});

test("the Node project entry finds the nearest config above a design file", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lloom-sdk-project-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const project = join(directory, "project");
  const designs = join(project, "designs");
  const config = join(project, "lloom.design.json");
  const source = join(designs, "example.lloom");
  await mkdir(designs, { recursive: true });
  await writeFile(join(directory, "lloom.design.json"), "{}");
  await writeFile(config, "{}");
  assert.equal(findProjectConfig(source), config);
  await rm(config);
  assert.equal(findProjectConfig(source), join(directory, "lloom.design.json"));
});
