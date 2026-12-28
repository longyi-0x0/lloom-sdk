import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { projectSizeResolver, readDesignProject } from "./index.cjs";
import { existsSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function findProjectConfig(file) {
  let folder = dirname(file);
  for (;;) {
    const config = resolve(folder, "lloom.design.json");
    if (existsSync(config)) return config;
    const parent = dirname(folder);
    if (parent === folder) return;
    folder = parent;
  }
}

// Resolve paths only. Hosts still own authorization, byte limits and file reads.
export function resolveDesignImport(specifier, importer) {
  const relative = /^\.\.?\//.test(specifier);
  if (!/\.lloom$/i.test(specifier) || (!relative && !/^(?:@[\w.-]+\/)?[\w-][\w.-]*\//.test(specifier)))
    throw new Error("Expected a relative .lloom import or a public package subpath: " + specifier);
  const file = realpathSync(relative ? resolve(dirname(importer), specifier) : createRequire(importer).resolve(specifier));
  if (!/\.lloom$/i.test(file)) throw new Error("导入必须指向 .lloom 文件 " + specifier);
  return file;
}

export function projectDocumentOptions(id, read) {
  const dependencies = new Map();
  const sizes = new Map();
  function dependency(file) {
    if (!dependencies.has(file)) dependencies.set(file, read(file));
    return dependencies.get(file);
  }
  return {
    options: {
      id,
      resolveRegionSize(region, moduleId) {
        const config = findProjectConfig(moduleId ?? id);
        if (!sizes.has(config)) {
          const platforms = config && readDesignProject(dependency(config)).platforms;
          sizes.set(config, projectSizeResolver(platforms));
        }
        return sizes.get(config)(region, moduleId);
      },
      resolveImport(specifier, importer) {
        const file = resolveDesignImport(specifier, importer);
        return { id: file, source: dependency(file) };
      },
    },
    revision(rootRevision) {
      if (!dependencies.size) return rootRevision;
      return createHash("sha256").update(JSON.stringify([rootRevision, [...dependencies].sort()])).digest("hex").slice(0, 24);
    },
  };
}
