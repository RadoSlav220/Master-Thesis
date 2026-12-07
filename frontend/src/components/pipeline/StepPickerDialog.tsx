import {
  Alert,
  Dialog,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Typography,
} from "@mui/material";
import type { PipelineStep } from "../../types";
import { stepDescription, stepDisplayName } from "../../utils/stepDisplay";

/**
 * Pick one GraFlex feature step from the live catalog. Choosing a step closes the dialog and
 * hands the step back to the caller, which spawns a new feature node connected downstream.
 */
export default function StepPickerDialog({
  open,
  steps,
  stepsError,
  onPick,
  onClose,
}: {
  open: boolean;
  steps: PipelineStep[];
  stepsError: boolean;
  onPick: (step: PipelineStep) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add a feature step</DialogTitle>
      <DialogContent dividers>
        {stepsError && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            Couldn't load steps from GraFlex — is it running?
          </Alert>
        )}
        {steps.length === 0 && !stepsError && (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No feature steps available.
          </Typography>
        )}
        <List dense>
          {steps.map((s) => (
            <ListItemButton
              key={s.name}
              onClick={() => {
                onPick(s);
                onClose();
              }}
            >
              <ListItemText
                primary={stepDisplayName(s.name)}
                secondary={stepDescription(s.name) || undefined}
                slotProps={{ primary: { variant: "body2", sx: { fontWeight: 600 } } }}
              />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
    </Dialog>
  );
}
