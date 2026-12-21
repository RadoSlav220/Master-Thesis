import type { Dataset, PipelineInput, PipelineSpec, TrainingBlock, TrainingSchema } from "../../types";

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

/** Read a stored pipeline's spec; anything that isn't a v2 spec (nothing saved yet) starts empty. */
export function parseSpec(graph: unknown): PipelineSpec {
  if (!graph || typeof graph !== "object" || (graph as { kind?: unknown }).kind !== "pipeline/v2") return emptySpec();
  const g = graph as Partial<PipelineSpec>;
  return {
    ...emptySpec(),
    ...g,
    network: { blocks: g.network?.blocks ?? [], model: g.network?.model ?? {} },
  } as PipelineSpec;
}

/** The first spot at or below `start` that no node in `layout` already occupies. */
export function freeSpot(
  layout: PipelineSpec["layout"],
  start: { x: number; y: number },
): { x: number; y: number } {
  const taken = Object.values(layout);
  let spot = start;
  while (taken.some((p) => Math.abs(p.x - spot.x) < 120 && Math.abs(p.y - spot.y) < 90)) {
    spot = { x: spot.x, y: spot.y + 130 };
  }
  return spot;
}

let counter = 0;
/** A spec-unique id (stable once saved). */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}

export const blockName = (block: TrainingBlock): string => String(block.config.name ?? "");

/** A block-name stem from a label: "Sofia Air (2)" → "sofia_air_2" ("data" if nothing is left). */
export function slugName(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "data";
}

/** `kind`, `kind_2`, ... — the first name no other block uses. */
export function uniqueName(base: string, blocks: TrainingBlock[]): string {
  const taken = new Set(blocks.map(blockName));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`)) i += 1;
  return `${base}_${i}`;
}

/**
 * How an input is labelled: its dataset's name, with " (2)", " (3)", ... when the same dataset
 * is used by more than one input (e.g. with different cleaning recipes).
 */
export function inputLabel(input: PipelineInput, inputs: PipelineInput[], datasets: Dataset[]): string {
  const name = datasets.find((d) => d.id === input.datasetId)?.name ?? "no dataset";
  const sameDataset = inputs.filter((i) => i.datasetId === input.datasetId);
  const position = sameDataset.findIndex((i) => i.id === input.id);
  return position > 0 ? `${name} (${position + 1})` : name;
}

/**
 * Which stored version a `data` block reading `input` gets: `features` when the input applies
 * a feature recipe, else `cleaned` when it applies a cleaning recipe, else `raw`.
 */
export function inputVersion(input: PipelineInput): "raw" | "cleaned" | "features" {
  if (input.features) return "features";
  if (input.cleaning) return "cleaned";
  return "raw";
}

/** The accent colours cycled across inputs, so several datasets stay tell-apart on the canvas. */
export const INPUT_COLORS = ["#2e7d32", "#1976d2", "#c62828", "#6a1b9a", "#ef6c00"];

/** Each block kind's role on the canvas: a label and a colour (blocks of one role share it). */
export const BLOCK_ROLES: { label: string; color: string; kinds: string[]; hint: string }[] = [
  { label: "Input", color: "#0277bd", kinds: ["data", "points"], hint: "Bring nodes in" },
  { label: "Combine", color: "#6a1b9a", kinds: ["union"], hint: "Put node sets together" },
  { label: "Process", color: "#2e7d32", kinds: ["project", "select", "graph", "time"], hint: "Transform the nodes" },
  { label: "Output", color: "#e65100", kinds: ["view", "dataview", "head"], hint: "Say what is predicted" },
  { label: "Objective", color: "#c62828", kinds: ["loss"], hint: "Say how it is scored" },
];

export function blockRole(kind: string): { label: string; color: string } {
  return BLOCK_ROLES.find((r) => r.kinds.includes(kind)) ?? { label: "Block", color: "#455a64" };
}

/** Required fields the editor fills in itself (never "missing" from the user's point of view). */
const AUTO_FILLED = new Set(["kind", "spec_version", "entity", "topology_entity", "version"]);

/**
 * The required settings of `block` that are still empty, per GraFlex's schema for its kind
 * (plus the pipeline input for a data/points block). Shown on the node and in its panel.
 */
export function missingRequired(block: TrainingBlock, schema: TrainingSchema): string[] {
  const model = schema.block_models[block.kind];
  const def = model ? schema.training_schema.$defs?.[model] : undefined;
  const missing: string[] = [];
  if (INPUT_KINDS.has(block.kind) && !block.input) missing.push("input");
  for (const field of def?.required ?? []) {
    if (AUTO_FILLED.has(field)) continue;
    const value = block.config[field];
    const empty =
      value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
    if (empty) missing.push(field);
  }
  return missing;
}

/** Blocks that read a pipeline input; they start a chain rather than read the previous block. */
export const INPUT_KINDS = new Set(["data", "points"]);

interface DerivedEdge {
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
    if (!explicit && !INPUT_KINDS.has(block.kind) && index > 0) {
      const previous = blocks[index - 1];
      edges.push({ id: `${previous.id}->${block.id}:chain`, source: previous.id, target: block.id, kind: "chain" });
    }
  });
  return edges;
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
 * `entity`, stations → `topology_entity`) and a `data` block's `version` from the recipes the
 * input applies (see `inputVersion`). `problems` lists what could not be filled in.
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
      else if (!dataset) problems.push(`Block “${blockName(block)}” reads an input with no dataset.`);
      else {
        const measurements = dataset.provenance?.graflexMeasurementEntity;
        const stations = dataset.provenance?.graflexStationEntity;
        if (block.kind === "data") {
          resolved.entity = measurements ?? "";
          resolved.version = inputVersion(input);
        }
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
