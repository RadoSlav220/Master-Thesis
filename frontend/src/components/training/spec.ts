import type { Dataset, PipelineSpec, TrainingBlock, TrainingSchema } from "../../types";

/** A new, empty pipeline spec. */
export function emptySpec(): PipelineSpec {
  return {
    kind: "pipeline/v2",
    inputs: [],
    network: { blocks: [], model: {} },
    optimisation: {},
    split: {},
    layout: {},
  };
}

/**
 * Read a stored pipeline's spec. Anything that isn't a v2 spec (nothing saved yet, or the old
 * feature-DAG shape) starts empty; `legacy` says whether something old was discarded.
 */
export function parseSpec(graph: unknown): { spec: PipelineSpec; legacy: boolean } {
  if (graph && typeof graph === "object" && (graph as { kind?: unknown }).kind === "pipeline/v2") {
    const g = graph as Partial<PipelineSpec>;
    return {
      spec: {
        ...emptySpec(),
        ...g,
        network: { blocks: g.network?.blocks ?? [], model: g.network?.model ?? {} },
      } as PipelineSpec,
      legacy: false,
    };
  }
  const hasContent = !!graph && typeof graph === "object" && Object.keys(graph as object).length > 0;
  const isEmptyDag =
    hasContent && Array.isArray((graph as { nodes?: unknown[] }).nodes) && (graph as { nodes: unknown[] }).nodes.length === 0;
  return { spec: emptySpec(), legacy: hasContent && !isEmptyDag };
}

let counter = 0;
/** A spec-unique id (stable once saved). */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}

export const blockName = (block: TrainingBlock): string => String(block.config.name ?? "");

/** `kind`, `kind_2`, ... — the first name no other block uses. */
export function uniqueName(base: string, blocks: TrainingBlock[]): string {
  const taken = new Set(blocks.map(blockName));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`)) i += 1;
  return `${base}_${i}`;
}

/** Blocks that start a chain (load or name nodes) rather than read the previous block. */
const ENTRY_KINDS = new Set(["data", "points"]);
/** Blocks that read a pipeline input's dataset tables. */
export const INPUT_KINDS = new Set(["data", "points"]);

export interface DerivedEdge {
  id: string;
  source: string;
  target: string;
  /** `ref`: an explicit block reference; `chain`: reads the previous block; `source`: a view's data source. */
  kind: "ref" | "chain" | "source";
  label?: string;
}

/**
 * The data flow between blocks, derived from the config — never stored separately. A block
 * reads the blocks its reference fields name (`inputs`, `input`, `prediction`, `target`); one
 * that names none reads the block before it (GraFlex's default chaining). A `source` (a view's
 * data block) is drawn separately, as where its targets come from.
 */
export function deriveEdges(blocks: TrainingBlock[], references: string[]): DerivedEdge[] {
  const byName = new Map(blocks.map((b) => [blockName(b), b]));
  const edges: DerivedEdge[] = [];
  blocks.forEach((block, index) => {
    let explicit = false;
    for (const field of references) {
      const value = block.config[field];
      const names = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      for (const name of names) {
        const from = byName.get(String(name));
        if (!from) continue;
        if (field === "source") {
          edges.push({ id: `${from.id}->${block.id}:source`, source: from.id, target: block.id, kind: "source", label: "source" });
        } else {
          explicit = true;
          edges.push({
            id: `${from.id}->${block.id}:${field}`,
            source: from.id,
            target: block.id,
            kind: "ref",
            label: field === "inputs" || field === "input" ? undefined : field,
          });
        }
      }
    }
    if (!explicit && !ENTRY_KINDS.has(block.kind) && index > 0) {
      const previous = blocks[index - 1];
      edges.push({ id: `${previous.id}->${block.id}:chain`, source: previous.id, target: block.id, kind: "chain" });
    }
  });
  return edges;
}

/** The JSON Schema properties of a block kind's model. */
export function blockProperties(schema: TrainingSchema, kind: string): Record<string, unknown> {
  const model = schema.block_models[kind];
  const def = model ? schema.training_schema.$defs?.[model] : undefined;
  return (def?.properties as Record<string, unknown> | undefined) ?? {};
}

/**
 * Wire `sourceId` into `targetId` by setting the target's reference field: appended to
 * `inputs`, else `input`, else (a `loss`) `prediction` for a head or `target` for a dataview.
 * Returns the updated blocks, or `null` if the target has no field that can take it.
 */
export function connectBlocks(
  blocks: TrainingBlock[],
  sourceId: string,
  targetId: string,
  schema: TrainingSchema,
): TrainingBlock[] | null {
  const source = blocks.find((b) => b.id === sourceId);
  const target = blocks.find((b) => b.id === targetId);
  if (!source || !target || source.id === target.id) return null;
  const props = blockProperties(schema, target.kind);
  const name = blockName(source);
  let patch: Record<string, unknown> | null = null;
  if ("inputs" in props) {
    const current = Array.isArray(target.config.inputs) ? (target.config.inputs as string[]) : [];
    patch = { inputs: current.includes(name) ? current : [...current, name] };
  } else if ("prediction" in props && source.kind === "head") {
    patch = { prediction: name };
  } else if ("target" in props && source.kind === "dataview") {
    patch = { target: name };
  } else if ("source" in props && source.kind === "data") {
    patch = { source: name };
  } else if ("input" in props) {
    patch = { input: name };
  }
  if (!patch) return null;
  return blocks.map((b) => (b.id === target.id ? { ...b, config: { ...b.config, ...patch } } : b));
}

/** Rename a block and every reference to it. */
export function renameBlock(
  blocks: TrainingBlock[],
  id: string,
  next: string,
  references: string[],
): TrainingBlock[] {
  const old = blockName(blocks.find((b) => b.id === id) ?? { id, kind: "", config: {} });
  return blocks.map((b) => {
    const config = { ...b.config };
    if (b.id === id) config.name = next;
    if (old) {
      for (const field of references) {
        const value = config[field];
        if (value === old) config[field] = next;
        else if (Array.isArray(value)) config[field] = value.map((v) => (v === old ? next : v));
      }
    }
    return { ...b, config };
  });
}

/** Drop a block and every reference to it. */
export function removeBlock(blocks: TrainingBlock[], id: string, references: string[]): TrainingBlock[] {
  const name = blockName(blocks.find((b) => b.id === id) ?? { id, kind: "", config: {} });
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => {
      const config = { ...b.config };
      for (const field of references) {
        const value = config[field];
        if (value === name) delete config[field];
        else if (Array.isArray(value)) config[field] = value.filter((v) => v !== name);
      }
      return { ...b, config };
    });
}

/**
 * Build the GraFlex training config for validation: each block as `{kind, ...config}`, with a
 * `data`/`points` block's tables filled in from its pipeline input's dataset (measurements →
 * `entity`, stations → `topology_entity`). `problems` lists what could not be filled in.
 */
export function resolveForValidation(
  spec: PipelineSpec,
  datasets: Dataset[],
): { body: { network: Record<string, unknown>; optimisation: Record<string, unknown>; split: Record<string, unknown> }; problems: string[] } {
  const problems: string[] = [];
  const inputs = new Map(spec.inputs.map((i) => [i.id, i]));
  const blocks = spec.network.blocks.map((block) => {
    const resolved: Record<string, unknown> = { kind: block.kind, ...block.config };
    if (INPUT_KINDS.has(block.kind)) {
      const input = block.input ? inputs.get(block.input) : undefined;
      const dataset = input?.datasetId ? datasets.find((d) => d.id === input.datasetId) : undefined;
      if (!input) problems.push(`Block “${blockName(block)}” reads no pipeline input.`);
      else if (!dataset) problems.push(`Input “${input.name}” has no dataset.`);
      else {
        const measurements = dataset.provenance?.graflexMeasurementEntity;
        const stations = dataset.provenance?.graflexStationEntity;
        if (block.kind === "data") resolved.entity = measurements ?? "";
        resolved.topology_entity = stations ?? "";
        if (!measurements || !stations) problems.push(`Dataset “${dataset.name}” has no GraFlex tables.`);
      }
    }
    return resolved;
  });
  return {
    body: { network: { blocks, model: spec.network.model }, optimisation: spec.optimisation, split: spec.split },
    problems,
  };
}

/** Turn a validation `loc` (`network.blocks.2.view.columns`) into words, naming the block. */
export function describeLoc(loc: string, blocks: TrainingBlock[]): string {
  const parts = loc.split(".");
  if (parts[0] === "network" && parts[1] === "blocks" && parts[2] !== undefined && /^\d+$/.test(parts[2])) {
    const block = blocks[Number(parts[2])];
    const rest = parts.slice(4).join(".");
    return block ? `Block “${blockName(block)}”${rest ? ` · ${rest}` : ""}` : loc;
  }
  return loc;
}
