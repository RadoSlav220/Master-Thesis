import { Box, Chip, IconButton, Stack, Typography } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import type { PipelineStepSpec } from "../../types";
import { stepDisplayName } from "../../utils/stepDisplay";
import { formatCell } from "./format";

/**
 * A recipe's ordered steps as numbered cards (run top to bottom), each showing its params.
 * With the edit callbacks given, each card gets reorder / edit / remove actions; without
 * them the list is read-only. Steps listed in `flagged` (by position) are outlined as a
 * warning — e.g. they name columns the reference dataset lacks.
 */
export default function StepList({
  steps,
  flagged,
  emptyText = "No steps yet — add one to start building the recipe.",
  onMove,
  onEdit,
  onRemove,
}: {
  steps: PipelineStepSpec[];
  flagged?: Set<number>;
  emptyText?: string;
  onMove?: (index: number, delta: number) => void;
  onEdit?: (index: number) => void;
  onRemove?: (index: number) => void;
}) {
  if (steps.length === 0) {
    return (
      <Box
        sx={{ p: 3, borderRadius: 1, border: "1px dashed", borderColor: "divider", textAlign: "center" }}
      >
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {emptyText}
        </Typography>
      </Box>
    );
  }
  return (
    <Stack spacing={1.5}>
      {steps.map((spec, index) => (
        <Box
          key={index}
          sx={{
            p: 1.5,
            borderRadius: 1,
            border: "1px solid",
            borderColor: flagged?.has(index) ? "warning.main" : "divider",
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Chip size="small" label={index + 1} />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {stepDisplayName(spec.type)}
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            {onMove && (
              <>
                <IconButton
                  size="small"
                  aria-label="Move up"
                  onClick={() => onMove(index, -1)}
                  disabled={index === 0}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label="Move down"
                  onClick={() => onMove(index, 1)}
                  disabled={index === steps.length - 1}
                >
                  <ArrowDownwardIcon fontSize="small" />
                </IconButton>
              </>
            )}
            {onEdit && (
              <IconButton size="small" aria-label="Edit step" onClick={() => onEdit(index)}>
                <EditIcon fontSize="small" />
              </IconButton>
            )}
            {onRemove && (
              <IconButton size="small" aria-label="Remove step" onClick={() => onRemove(index)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            )}
          </Stack>
          {Object.keys(spec.config).length > 0 && (
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", mt: 1, gap: 0.5 }}>
              {Object.entries(spec.config).map(([key, value]) => (
                <Chip key={key} size="small" variant="outlined" label={`${key}: ${formatCell(value)}`} />
              ))}
            </Stack>
          )}
        </Box>
      ))}
    </Stack>
  );
}
