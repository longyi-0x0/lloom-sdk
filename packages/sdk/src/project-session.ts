import { EditorSession } from "@lonyi/lloom-editor";
import type { EditorSessionOptions, EditorViewState } from "@lonyi/lloom-editor";
import { projectSizeResolver, readDesignProject } from "@lonyi/lloom-project";

export function openProject(configText: string) {
  const project = readDesignProject(configText);
  return { project, documentOptions: { resolveRegionSize: projectSizeResolver(project.platforms) } };
}

export function createEditor(source: string, options: EditorSessionOptions): EditorSession;
export function createEditor<View extends EditorViewState>(
  source: string, options: EditorSessionOptions, initialState: View,
): EditorSession<View>;
export function createEditor(source: string, options: EditorSessionOptions, initialState: EditorViewState = {}) {
  return new EditorSession(source, options, initialState);
}
