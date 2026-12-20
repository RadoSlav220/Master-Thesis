import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import type { PipelineStep, PipelineStepSpec } from "../../types";
import { stepDescription, stepDisplayName } from "../../utils/stepDisplay";
import SchemaFields from "../forms/SchemaFields";

/**
 * The step-picker dialog: choose a step and fill its params from its JSON Schema. When an
 * `initial` step is given the dialog opens pre-filled to edit it in place; otherwise it adds
 * a new step.
 */
export default function StepDialog({
  open,
  steps,
  initial,
  onClose,
  onAdd,
}: {
  open: boolean;
  steps: PipelineStep[];
  initial: PipelineStepSpec | null;
  onClose: () => void;
  onAdd: (spec: PipelineStepSpec) => void;
}) {
  const [selected, setSelected] = useState("");
  const [config, setConfig] = useState<Record<string, unknown>>({});

  const isEdit = initial !== null;

  // Seed (or clear) the form each time the dialog opens, from the step being edited if any.
  useEffect(() => {
    if (!open) return;
    setSelected(initial?.type ?? "");
    setConfig(initial?.config ?? {});
  }, [open, initial]);

  const selectedSchema = useMemo(
    () => steps.find((s) => s.name === selected)?.schema ?? {},
    [steps, selected],
  );

  const choose = (name: string) => {
    setSelected(name);
    setConfig({});
  };

  const confirm = () => {
    if (!selected) return;
    // Drop undefined values so GraFlex gets only the params the user set.
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(config)) {
      if (v !== undefined) clean[k] = v;
    }
    onAdd({ type: selected, config: clean });
    setSelected("");
    setConfig({});
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isEdit ? "Edit step" : "Add a step"}</DialogTitle>
      <DialogContent>
        <TextField
          select
          size="small"
          fullWidth
          label="Step"
          value={selected}
          onChange={(e) => choose(e.target.value)}
          sx={{ mt: 1 }}
        >
          {steps.map((s) => (
            <MenuItem key={s.name} value={s.name}>
              {stepDisplayName(s.name)}
            </MenuItem>
          ))}
        </TextField>
        {selected && stepDescription(selected) && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5 }}>
            {stepDescription(selected)}
          </Typography>
        )}
        {selected && <SchemaFields schema={selectedSchema} value={config} onChange={setConfig} />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={confirm} disabled={!selected}>
          {isEdit ? "Save" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
