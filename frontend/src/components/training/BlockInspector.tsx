import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import type { PipelineInput, TrainingBlock, TrainingSchema } from "../../types";
import SchemaFields from "../forms/SchemaFields";
import ComponentPicker from "./ComponentPicker";
import { blockName, INPUT_KINDS } from "./spec";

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

  const exclude = [
    "kind",
    "name",
    ...references,
    ...(INPUT_KINDS.has(block.kind) ? ["entity", "topology_entity"] : []),
    ...(ownComponent ? [ownComponent.kind_key, ownComponent.config_key] : []),
  ];
  const setConfig = (config: Record<string, unknown>) => onChange({ ...block, config: { ...config, name } });

  return (
    <Paper
      elevation={8}
      sx={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: 380,
        p: 2,
        display: "flex",
        flexDirection: "column",
        borderLeft: "1px solid",
        borderColor: "divider",
        borderRadius: 0,
        zIndex: 5,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <Chip size="small" label={`#${index + 1}`} />
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
          {block.kind} block
        </Typography>
        <Tooltip title="Run earlier">
          <span>
            <IconButton size="small" disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUpwardIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Run later">
          <span>
            <IconButton size="small" disabled={index === blocks.length - 1} onClick={() => onMove(1)}>
              <ArrowDownwardIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      {typeof def?.description === "string" && (
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
          {def.description}
        </Typography>
      )}
      <Divider sx={{ mb: 2 }} />

      <Box sx={{ flexGrow: 1, overflowY: "auto", pr: 0.5 }}>
        <Stack spacing={2}>
          <TextField
            size="small"
            label="Name *"
            value={name}
            error={!name || duplicate}
            helperText={!name ? "Required" : duplicate ? "Another block has this name" : "Other blocks refer to it by name"}
            onChange={(e) => onRename(e.target.value)}
          />

          {INPUT_KINDS.has(block.kind) && (
            <TextField
              select
              size="small"
              label="Pipeline input *"
              value={block.input ?? ""}
              helperText={
                inputs.length === 0
                  ? "Add an input on the Inputs tab first"
                  : block.kind === "data"
                    ? "Its feature rows become this block's nodes; its stations give their positions"
                    : "Its stations give these nodes' positions"
              }
              onChange={(e) => onChange({ ...block, input: e.target.value || null })}
            >
              {inputs.map((input) => (
                <MenuItem key={input.id} value={input.id}>
                  {input.name || "unnamed input"}
                </MenuItem>
              ))}
            </TextField>
          )}

          {references.map((field) =>
            field === "inputs" ? (
              <TextField
                key={field}
                select
                size="small"
                label={`${field} *`}
                helperText="The blocks this one combines"
                value={Array.isArray(block.config.inputs) ? (block.config.inputs as string[]) : []}
                slotProps={{ select: { multiple: true } }}
                onChange={(e) => {
                  const v = e.target.value as unknown;
                  setConfig({ ...block.config, inputs: typeof v === "string" ? v.split(",") : (v as string[]) });
                }}
              >
                {otherNames.map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <TextField
                key={field}
                select
                size="small"
                label={field}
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

          {ownComponent && (
            <ComponentPicker
              label={ownComponent.kind_key}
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
              emptyText="No further settings."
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
        </Stack>
      </Box>

      <Divider sx={{ my: 2 }} />
      <Button color="error" variant="outlined" startIcon={<DeleteIcon />} onClick={onDelete}>
        Delete block
      </Button>
    </Paper>
  );
}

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
