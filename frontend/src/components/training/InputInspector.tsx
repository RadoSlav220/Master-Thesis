import { Button, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import type { Dataset, PipelineInput, TrainingBlock } from "../../types";
import RecipeRefPicker from "../recipe/RecipeRefPicker";
import SidePanel, { PanelSection } from "./SidePanel";
import { blockName, inputLabel, inputVersion } from "./spec";

/**
 * Edit one pipeline input: the dataset, and the (optional) cleaning and feature recipes
 * applied to it — by name and version; pin a version to keep the pipeline stable when the recipe
 * changes. Lists the blocks that read it, each of which can be unlinked.
 */
export default function InputInspector({
  input,
  inputs,
  blocks,
  datasets,
  onChange,
  onUnlink,
  onDelete,
  onClose,
}: {
  input: PipelineInput;
  inputs: PipelineInput[];
  blocks: TrainingBlock[];
  datasets: Dataset[];
  onChange: (next: PipelineInput) => void;
  onUnlink: (blockId: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const readers = blocks.filter((b) => b.input === input.id);
  return (
    <SidePanel
      title={inputLabel(input, inputs, datasets)}
      subtitle="A dataset with the recipes applied to it."
      onClose={onClose}
      footer={
        <Button fullWidth color="error" variant="outlined" startIcon={<DeleteIcon />} onClick={onDelete}>
          Delete input
        </Button>
      }
    >
      <PanelSection title="Dataset">
        <TextField
          select
          fullWidth
          size="small"
          label="Dataset"
          value={input.datasetId ?? ""}
          error={!input.datasetId}
          helperText={datasets.length === 0 ? "Upload a dataset on the Datasets page first" : undefined}
          onChange={(e) => onChange({ ...input, datasetId: e.target.value || null })}
        >
          {datasets.map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name}
            </MenuItem>
          ))}
        </TextField>
      </PanelSection>

      <PanelSection title="Recipes" hint="Applied in order; pin a version to keep this pipeline stable.">
        <RecipeRefPicker
          fullWidth
          stage="cleaning"
          label="Cleaning (optional)"
          value={input.cleaning}
          allowNone
          noneLabel="None (use the raw data)"
          onChange={(cleaning) => onChange({ ...input, cleaning })}
        />
        <RecipeRefPicker
          fullWidth
          stage="features"
          label="Features (optional)"
          value={input.features}
          allowNone
          noneLabel={input.cleaning ? "None (use the cleaned data)" : "None (use the raw data)"}
          onChange={(features) => onChange({ ...input, features })}
        />
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Blocks reading this input get its <strong>{inputVersion(input)}</strong> data.
        </Typography>
      </PanelSection>

      <PanelSection title="Used by">
        {readers.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No block reads this input yet — use its “+” to add one.
          </Typography>
        ) : (
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
            {readers.map((b) => (
              <Chip key={b.id} size="small" label={blockName(b)} onDelete={() => onUnlink(b.id)} />
            ))}
          </Stack>
        )}
      </PanelSection>
    </SidePanel>
  );
}
