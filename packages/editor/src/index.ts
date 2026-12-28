import { address, mergeEditedVisible, proposePatch, readDocument, resolveStateId, resolveStateLayers, revision, writeDocument } from "@lonyi/lloom-core";
import type { Document, DocumentOptions, Layer, Operation, TokenValue } from "@lonyi/lloom-core";

export interface EditorViewState {
  stateId?: string;
  layerId?: string;
}

export interface EditorSelection {
  region: string;
  layer: string;
  index: number;
}

/** One history per open file. UI mounts may share it while the project stays open. */
export class EditorHistory {
  readonly undo: string[] = [];
  readonly redo: string[] = [];
  source?: string;

  sync(source: string) {
    if (source !== this.source) {
      this.undo.length = this.redo.length = 0;
      this.source = source;
    }
  }
}

export interface EditorSessionOptions {
  history?: EditorHistory;
  documentOptions?: DocumentOptions;
  onChange(source: string): void;
}

function validateTokenVariants(name: string, variants: ReadonlyMap<string, TokenValue>) {
  const [[first, baseline], ...others] = variants;
  const type = (value: TokenValue) =>
    typeof value === "string" && /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(value) ? "颜色" : typeof value;
  for (const [choice, value] of others) {
    function compare(expected: TokenValue, actual: TokenValue, path: string) {
      const prefix = `@!${name}「${first}」与「${choice}」的 Token 结构不一致：`;
      if (type(expected) !== type(actual)) throw new Error(prefix + path + " 类型不同");
      if (typeof expected !== "object" || typeof actual !== "object") return;
      for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
        const next = path ? path + "." + key : key;
        if (!Object.hasOwn(expected, key) || !Object.hasOwn(actual, key))
          throw new Error(prefix + `「${Object.hasOwn(expected, key) ? choice : first}」缺少 ${next}`);
        compare(expected[key], actual[key], next);
      }
    }
    compare(baseline, value, "");
  }
}

export function visibleLayers(document: Document, stateId?: string) {
  return (stateId === "" ? null : resolveStateLayers(document, stateId)) ?? document.layers.filter(layer => !layer.portal);
}

export class EditorSession<View extends EditorViewState = EditorViewState> {
  private source: string;
  private readonly history: EditorHistory;
  private currentRegion = "";
  private parents: { id: string; state: View }[] = [];
  state: View;
  selection?: EditorSelection;

  constructor(source: string, private readonly options: EditorSessionOptions, private readonly initialState: View) {
    this.source = source;
    this.history = options.history ?? new EditorHistory();
    this.history.sync(source);
    this.state = { ...initialState };
  }

  get data() { return this.source; }
  get regionId() { return this.currentRegion; }
  get ancestors(): readonly { id: string }[] { return this.parents; }

  setSource(source: string) {
    if (source === this.source) return false;
    this.source = source;
    this.history.sync(source);
    this.selection = undefined;
    return true;
  }

  read(region = this.currentRegion) {
    return readDocument(this.source, region || undefined, this.options.documentOptions);
  }

  resolveDocument() {
    const root = readDocument(this.source, undefined, {
      ...this.options.documentOptions,
      inspectTokens: (name, variants) => {
        validateTokenVariants(name, variants);
        this.options.documentOptions?.inspectTokens?.(name, variants);
      },
    });
    const current = root.regions.find(region => region.id === this.currentRegion);
    let document: Document;
    if (!current || this.parents.some(parent => !root.regions.some(region => region.id === parent.id))) {
      this.parents.length = 0;
      this.state = { ...this.initialState };
      document = root;
    } else {
      document = { ...current, regions: root.regions, conditions: root.conditions };
    }
    this.currentRegion = document.id;
    const stateId = this.state.stateId === "" ? "" :
      document.states.find(state => state.id === this.state.stateId)?.id ?? resolveStateId(document) ?? "";
    const layers = visibleLayers(document, stateId);
    const layerId = layers.find(layer => layer.id === this.state.layerId)?.id ?? layers[0]?.id ?? "";
    this.state = { ...this.state, stateId, layerId };
    return { document, layers };
  }

  openRegion(id: string, ancestor?: number, stateId?: string) {
    const region = this.read(id);
    const index = ancestor ?? this.parents.findIndex(item => item.id === id);
    if (index >= 0 && index < this.parents.length) {
      this.state = this.parents[index].state;
      this.parents.length = index;
    } else if (id !== this.currentRegion) {
      if (this.currentRegion) this.parents.push({ id: this.currentRegion, state: this.state });
      this.state = { ...this.initialState, stateId };
    }
    this.currentRegion = id;
    return region;
  }

  switchVariant(id: string) {
    const region = this.read(id);
    this.currentRegion = id;
    this.selection = undefined;
    return region;
  }

  setActiveState(id: string) {
    const document = this.read();
    this.currentRegion = document.id;
    const state = document.states.find(state => state.id === id);
    if (id && !state) throw new Error("未知状态 id：" + id);
    const layers = visibleLayers(document, id);
    const layerId = layers.find(layer => layer.id === this.state.layerId)?.id ?? layers[0]?.id;
    this.state = { ...this.state, layerId, stateId: id };
    return state;
  }

  selectionTarget(includeLayer: boolean) {
    if (!this.currentRegion) return;
    const document = this.read();
    const layer = includeLayer ? document.layers.find(item => item.id === this.state.layerId) : undefined;
    const selected = this.selection;
    if (layer && selected?.region === document.id && selected.layer === layer.id) {
      const item = layer.elements[selected.index];
      if (item) return address(document, layer, item, selected.index);
    }
    return address(document, layer);
  }

  commitSource(source: string) {
    this.commit(source, "edit");
  }

  private commit(source: string, action: "edit" | "undo" | "redo") {
    if (this.source === source) return;
    if (this.history.source !== this.source) throw new Error("文档已更改，请重新打开后再编辑。");
    const { undo, redo } = this.history;
    const previous = this.source;
    this.source = source;
    try {
      this.options.onChange(source);
    } catch (error) {
      if (this.source === source) this.source = previous;
      throw error;
    }
    if (this.source !== source) return;
    if (action === "undo") {
      undo.pop();
      redo.push(previous);
    } else {
      if (action === "redo") redo.pop();
      else redo.length = 0;
      undo.push(previous);
      if (undo.length > 100) undo.shift();
    }
    this.history.source = source;
  }

  editLayers(edited: readonly (Pick<Layer, "id" | "name"> & Partial<Pick<Layer, "elements">>)[]) {
    const document = this.read();
    const originals = new Map(document.layers.map(layer => [layer.id, layer]));
    const ids = new Set(originals.keys());
    let selectedLayer: string | undefined;
    const layers = edited.map(layer => {
      if (layer.elements) {
        return { ...originals.get(layer.id), ...layer, elements: layer.elements };
      }
      let { id } = layer;
      if (ids.has(id)) {
        let number = 1;
        while (ids.has("layer-" + number)) number++;
        id = "layer-" + number;
      }
      ids.add(id);
      selectedLayer = id;
      return { ...layer, id, elements: [] };
    });
    const candidate = writeDocument(mergeEditedVisible(document, this.state.stateId, layers), this.options.documentOptions);
    const validationOptions = document.conditions?.length
      ? { ...this.options.documentOptions, conditions: Object.fromEntries(document.conditions.map(item => [item.name, item.selected])) }
      : this.options.documentOptions;
    readDocument(candidate, undefined, validationOptions);
    this.commitSource(candidate);
    return selectedLayer;
  }

  createHistory() {
    const { undo, redo } = this.history;
    return {
      status: () => ({ undo: undo.length > 0, redo: redo.length > 0 }),
      apply: async (change: Operation | "undo" | "redo", isActive: () => boolean = () => true) => {
        if (!isActive() || this.history.source !== this.source) return false;
        const source = this.source;
        if (typeof change === "string") {
          const next = (change === "undo" ? undo : redo).at(-1);
          if (next === undefined) return false;
          readDocument(next, undefined, this.options.documentOptions);
          this.commit(next, change);
        } else {
          const proposal = await proposePatch({ source, baseRevision: await revision(source), operations: [change] }, undefined, this.options.documentOptions);
          if (!isActive() || this.source !== source || this.history.source !== source) return false;
          this.commitSource(proposal.after);
        }
        return true;
      },
    };
  }
}
