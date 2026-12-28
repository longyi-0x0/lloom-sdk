export function findProjectConfig(file: string): string | undefined;
export function resolveDesignImport(specifier: string, importer: string): string;
export function projectDocumentOptions(id: string, read: (path: string) => string): {
  options: import("@lonyi/lloom-core").DocumentOptions;
  revision(rootRevision: string): string;
};
