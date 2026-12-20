import { Alert, Box, Button, Card, CardContent, Chip, IconButton, MenuItem, Stack, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import type { Dataset, PipelineInput, TrainingBlock } from "../../types";
import RecipeRefPicker from "../recipe/RecipeRefPicker";
import { blockName, newId } from "./spec";

/**
 * A pipeline's inputs: each a dataset with the cleaning recipe (and optionally a feature
 * recipe) applied to it, by name and version. Training `data`/`points` blocks read an input;
 * several inputs (e.g. air quality + weather) let one network combine datasets.
 */
export default function InputsPanel({
  inputs,
  blocks,
  datasets,
  onChange,
}: {
  inputs: PipelineInput[];
  blocks: TrainingBlock[];
  datasets: Dataset[];
  onChange: (next: PipelineInput[]) => void;
}) {
  const update = (id: string, patch: Partial<PipelineInput>) =>
    onChange(inputs.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const add = () => {
    const taken = new Set(inputs.map((i) => i.name));
    let n = inputs.length + 1;
    while (taken.has(`input_${n}`)) n += 1;
    onChange([
      ...inputs,
      { id: newId("in"), name: `input_${n}`, datasetId: datasets[0]?.id ?? null, cleaning: null, features: null },
    ]);
  };

  return (
    <Box sx={{ p: 3, overflowY: "auto", height: "100%" }}>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2, maxWidth: 820 }}>
        Each input is a dataset with the recipes applied to it. Recipes are referenced by name and version — pin a
        version to keep this pipeline stable when the recipe changes. Training blocks of kind <code>data</code> and{" "}
        <code>points</code> read an input.
      </Typography>
      {datasets.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Upload a dataset on the Datasets page to use it as an input.
        </Alert>
      )}
      <Stack spacing={2} sx={{ maxWidth: 1100 }}>
        {inputs.map((input) => {
          const usedBy = blocks.filter((b) => b.input === input.id).map(blockName);
          const nameTaken = inputs.some((i) => i.id !== input.id && i.name === input.name);
          return (
            <Card key={input.id} variant="outlined">
              <CardContent>
                <Stack direction={{ xs: "column", lg: "row" }} spacing={2} sx={{ alignItems: { lg: "flex-start" } }}>
                  <TextField
                    size="small"
                    label="Input name"
                    value={input.name}
                    error={!input.name || nameTaken}
                    helperText={!input.name ? "Required" : nameTaken ? "Already used" : " "}
                    onChange={(e) => update(input.id, { name: e.target.value })}
                    sx={{ width: 180 }}
                  />
                  <TextField
                    select
                    size="small"
                    label="Dataset"
                    value={input.datasetId ?? ""}
                    error={!input.datasetId}
                    helperText={!input.datasetId ? "Required" : " "}
                    onChange={(e) => update(input.id, { datasetId: e.target.value || null })}
                    sx={{ width: 220 }}
                  >
                    {datasets.map((d) => (
                      <MenuItem key={d.id} value={d.id}>
                        {d.name}
                      </MenuItem>
                    ))}
                  </TextField>
                  <RecipeRefPicker
                    stage="cleaning"
                    label="Cleaning recipe"
                    value={input.cleaning}
                    onChange={(cleaning) => update(input.id, { cleaning })}
                  />
                  <RecipeRefPicker
                    stage="features"
                    label="Feature recipe"
                    value={input.features}
                    allowNone
                    onChange={(features) => update(input.id, { features })}
                  />
                  <Box sx={{ flexGrow: 1 }} />
                  <IconButton aria-label="Remove input" onClick={() => onChange(inputs.filter((i) => i.id !== input.id))}>
                    <DeleteIcon />
                  </IconButton>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: "center", flexWrap: "wrap" }}>
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    Read by:
                  </Typography>
                  {usedBy.length === 0 ? (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      no block yet
                    </Typography>
                  ) : (
                    usedBy.map((n) => <Chip key={n} size="small" label={n} />)
                  )}
                  {!input.cleaning && (
                    <Chip size="small" color="warning" variant="outlined" label="No cleaning recipe — raw data" />
                  )}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Stack>
      <Button startIcon={<AddIcon />} sx={{ mt: 2 }} onClick={add} disabled={datasets.length === 0}>
        Add input
      </Button>
    </Box>
  );
}
