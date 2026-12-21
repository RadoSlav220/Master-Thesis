import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import type { Dataset, PipelineInput, RecipeRef } from "../../types";
import RecipeRefPicker from "../recipe/RecipeRefPicker";

/**
 * Create a pipeline input in one go: the dataset, and optionally the cleaning and feature
 * recipes applied to it, each by name and version. The input is labelled by its
 * dataset. Editing an existing input happens in the canvas side panel instead.
 */
export default function AddInputDialog({
  open,
  datasets,
  onClose,
  onCreate,
}: {
  open: boolean;
  datasets: Dataset[];
  onClose: () => void;
  onCreate: (input: Omit<PipelineInput, "id">) => void;
}) {
  const [datasetId, setDatasetId] = useState("");
  const [cleaning, setCleaning] = useState<RecipeRef | null>(null);
  const [features, setFeatures] = useState<RecipeRef | null>(null);

  // Start fresh each time it opens.
  useEffect(() => {
    if (!open) return;
    setDatasetId("");
    setCleaning(null);
    setFeatures(null);
  }, [open]);

  const canCreate = !!datasetId;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add an input</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          A dataset with the recipes applied to it. Pin a recipe version to keep this pipeline stable when the recipe
          changes.
        </Typography>
        {datasets.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>
            No datasets yet —{" "}
            <Link component={RouterLink} to="/datasets">
              upload one on the Datasets page
            </Link>
            .
          </Alert>
        )}
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            select
            size="small"
            label="Dataset *"
            value={datasetId}
            onChange={(e) => setDatasetId(e.target.value)}
            disabled={datasets.length === 0}
          >
            {datasets.map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <RecipeRefPicker
            fullWidth
            stage="cleaning"
            label="Cleaning recipe"
            value={cleaning}
            allowNone
            noneLabel="None (use the raw data)"
            onChange={setCleaning}
          />
          <RecipeRefPicker
            fullWidth
            stage="features"
            label="Feature recipe"
            value={features}
            allowNone
            noneLabel={cleaning ? "None (use the cleaned data)" : "None (use the raw data)"}
            onChange={setFeatures}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!canCreate}
          onClick={() => onCreate({ datasetId, cleaning, features })}
        >
          Add input
        </Button>
      </DialogActions>
    </Dialog>
  );
}

