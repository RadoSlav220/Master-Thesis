import { Alert, Button, Chip, IconButton, ListSubheader, MenuItem, TextField, Tooltip } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteIcon from "@mui/icons-material/Delete";
import type { Dataset, PipelineInput, TrainingBlock, TrainingSchema } from "../../types";
import SchemaFields from "../forms/SchemaFields";
import ComponentPicker from "./ComponentPicker";
import SidePanel, { PanelSection } from "./SidePanel";
import { blockName, INPUT_KINDS, inputLabel, inputVersion, missingRequired } from "./spec";

/**
 * Edit one training block. Every field comes from GraFlex's schema for the block's kind:
 * references to other blocks become pickers of block names, registered components become
 * catalog pickers, a data/points block picks a pipeline input instead of raw table names, and
 * everything else is a generated form.
 */
export default function BlockInspector({
  block,
  index,
  blocks,
  schema,
  inputs,
  datasets,
  onAddDataBlock,
  onChange,
  onRename,
  onMove,
  onDelete,
  onClose,
}: {
  block: TrainingBlock;
  index: number;
  blocks: TrainingBlock[];
  schema: TrainingSchema;
  inputs: PipelineInput[];
  datasets: Dataset[];
  /** Create a data block reading this input (placed before this block) and return its name. */
  onAddDataBlock: (inputId: string) => string;
  onChange: (next: TrainingBlock) => void;
  onRename: (name: string) => void;
  onMove: (delta: number) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const model = schema.block_models[block.kind];
  const def = model ? schema.training_schema.$defs?.[model] : undefined;
  const props = (def?.properties ?? {}) as Record<string, unknown>;
  const references = schema.block_references.filter((r) => r in props);
  const componentFields = schema.component_fields.filter((f) => f.model === model);
  const ownComponent = componentFields.find((f) => f.field === null);
  const fieldComponents = new Map(componentFields.filter((f) => f.field !== null).map((f) => [f.field as string, f]));
  const otherNames = blocks.filter((b) => b.id !== block.id).map(blockName).filter(Boolean);
  const name = blockName(block);
  const duplicate = blocks.some((b) => b.id !== block.id && blockName(b) === name);
  const readInput = inputs.find((i) => i.id === block.input);
  const missing = new Set(missingRequired(block, schema));

  const exclude = [
    "kind",
    "name",
    ...references,
    // Filled in from the input: its dataset's tables, and (data) which version its recipes give.
    ...(INPUT_KINDS.has(block.kind) ? ["entity", "topology_entity", "version"] : []),
    ...(ownComponent ? [ownComponent.kind_key, ownComponent.config_key] : []),
  ];
  const setConfig = (config: Record<string, unknown>) => onChange({ ...block, config: { ...config, name } });

  const description = typeof def?.description === "string" ? def.description.split("\n\n")[0] : undefined;

  return (
    <SidePanel
      title={`${block.kind} block`}
      subtitle={description}
      onClose={onClose}
      actions={
        <>
          <Chip size="small" label={`#${index + 1}`} sx={{ mr: 0.5 }} />
          <Tooltip title="Run earlier">
            <span>
              <IconButton size="small" aria-label="Run earlier" disabled={index === 0} onClick={() => onMove(-1)}>
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Run later">
            <span>
              <IconButton
                size="small"
                aria-label="Run later"
                disabled={index === blocks.length - 1}
                onClick={() => onMove(1)}
              >
                <ArrowDownwardIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </>
      }
      footer={
        <Button fullWidth color="error" variant="outlined" startIcon={<DeleteIcon />} onClick={onDelete}>
          Delete block
        </Button>
      }
    >
      {missing.size > 0 && (
        <Alert severity="warning" variant="outlined" sx={{ py: 0 }}>
          Still needed: {[...missing].join(", ")}
        </Alert>
      )}

      <PanelSection title="Block">
        <TextField
          fullWidth
          size="small"
          label="Name"
          value={name}
          error={!name || duplicate}
          helperText={!name ? "Required" : duplicate ? "Another block has this name" : "Other blocks refer to it by this name"}
          onChange={(e) => onRename(e.target.value)}
        />
        {INPUT_KINDS.has(block.kind) && (
          <TextField
            select
            fullWidth
            size="small"
            label="Input"
            value={block.input ?? ""}
            error={!block.input}
            helperText={
              inputs.length === 0
                ? "Add an input on the canvas first (“Add input”)"
                : block.kind === "data"
                  ? readInput
                    ? `Its ${inputVersion(readInput)} rows become this block's nodes`
                    : "Its rows become this block's nodes"
                  : "Its stations give these nodes' positions"
            }
            onChange={(e) => onChange({ ...block, input: e.target.value || null })}
          >
            {inputs.map((input) => (
              <MenuItem key={input.id} value={input.id}>
                {inputLabel(input, inputs, datasets)}
              </MenuItem>
            ))}
          </TextField>
        )}
      </PanelSection>

      {references.length > 0 && (
        <PanelSection title="Reads">
          {references.map((field) =>
            field === "inputs" ? (
              <TextField
                key={field}
                select
                fullWidth
                size="small"
                label="Inputs *"
                error={missing.has("inputs")}
                helperText="The blocks this one combines — pick a dataset to add a data block for it"
                value={Array.isArray(block.config.inputs) ? (block.config.inputs as string[]) : []}
                slotProps={{ select: { multiple: true } }}
                onChange={(e) => {
                  const v = e.target.value as unknown;
                  const picked = typeof v === "string" ? v.split(",") : (v as string[]);
                  // A dataset pick creates a data block reading it, and takes its place in the list.
                  const names = picked.map((p) => (p.startsWith(DATASET_PICK) ? onAddDataBlock(p.slice(DATASET_PICK.length)) : p));
                  setConfig({ ...block.config, inputs: names.filter(Boolean) });
                }}
              >
                <ListSubheader>Blocks</ListSubheader>
                {otherNames.length === 0 && (
                  <MenuItem disabled>
                    <em>No other blocks yet</em>
                  </MenuItem>
                )}
                {otherNames.map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
                {inputs.length > 0 && <ListSubheader>Datasets — adds a data block</ListSubheader>}
                {inputs.map((input) => (
                  <MenuItem key={input.id} value={`${DATASET_PICK}${input.id}`}>
                    + {inputLabel(input, inputs, datasets)}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <TextField
                key={field}
                select
                fullWidth
                size="small"
                label={field[0].toUpperCase() + field.slice(1) + (missing.has(field) ? " *" : "")}
                error={missing.has(field)}
                helperText={referenceHelp(field)}
                value={typeof block.config[field] === "string" ? (block.config[field] as string) : ""}
                onChange={(e) => {
                  const next = { ...block.config };
                  if (e.target.value) next[field] = e.target.value;
                  else delete next[field];
                  setConfig(next);
                }}
              >
                <MenuItem value="">
                  <em>{field === "source" ? "None" : "The previous block"}</em>
                </MenuItem>
                {otherNames.map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
              </TextField>
            ),
          )}
        </PanelSection>
      )}

      <PanelSection title="Settings">
        {ownComponent && (
          <ComponentPicker
            label={ownComponent.kind_key[0].toUpperCase() + ownComponent.kind_key.slice(1)}
            spec={ownComponent}
            components={schema.components[ownComponent.registry] ?? []}
            value={block.config}
            onChange={(next) => {
              const entry = (next ?? {}) as Record<string, unknown>;
              const config = { ...block.config };
              delete config[ownComponent.kind_key];
              delete config[ownComponent.config_key];
              setConfig({ ...config, ...entry });
            }}
          />
        )}
        {!def ? (
          <Alert severity="warning">GraFlex doesn't describe a “{block.kind}” block.</Alert>
        ) : (
          <SchemaFields
            schema={def}
            defs={schema.training_schema.$defs}
            value={block.config}
            exclude={exclude}
            emptyText="This block has no further settings."
            errorFields={missing}
            onChange={setConfig}
            renderField={(field, current, set, label) => {
              const spec = fieldComponents.get(field);
              if (!spec) return undefined;
              return (
                <ComponentPicker
                  label={label}
                  spec={spec}
                  components={schema.components[spec.registry] ?? []}
                  value={current}
                  onChange={set}
                />
              );
            }}
          />
        )}
      </PanelSection>
    </SidePanel>
  );
}

/** Value prefix of a "dataset" choice in a union's inputs (never stored). */
const DATASET_PICK = "__dataset:";

function referenceHelp(field: string): string {
  switch (field) {
    case "input":
      return "The block this one reads";
    case "source":
      return "The data block whose columns are predicted";
    case "prediction":
      return "The head whose output is scored";
    case "target":
      return "The dataview it is scored against";
    default:
      return "";
  }
}
