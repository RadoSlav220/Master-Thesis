import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import { stepDisplayName } from "../../utils/stepDisplay";
import { NodeActions } from "./SourceNode";

export interface StepNodeData {
  stepType?: string;
  config?: Record<string, unknown>;
  /** Spawn a feature node connected downstream of this node (wired by the editor). */
  onAddFrom?: (nodeId: string) => void;
  /** Delete this node and its edges (wired by the editor). */
  onDelete?: (nodeId: string) => void;
  [key: string]: unknown;
}

/** Render a config value compactly for a chip label. */
function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * A pipeline step ("Graph Block"): one GraFlex feature-engineering step. It has an input handle
 * on the left and an output handle on the right. The chosen step's params show as chips so the
 * block reads at a glance. Hovering/selecting reveals a "+" to grow another step downstream.
 */
export default function StepNode({ id, data, selected }: NodeProps) {
  const d = data as StepNodeData;
  const configEntries = Object.entries(d.config ?? {}).filter(([, v]) => v !== undefined && v !== "");
  return (
    <Box className="pipeline-node" sx={{ width: 200, position: "relative" }}>
      <Box
        sx={{
          width: "100%",
          borderRadius: 2,
          border: "1.5px solid",
          borderColor: selected ? "primary.main" : "divider",
          bgcolor: "#fff",
          boxShadow: selected ? "0 0 0 3px rgba(25,118,210,0.18)" : "0 2px 8px rgba(0,0,0,0.10)",
          overflow: "hidden",
          transition: "box-shadow 0.15s, border-color 0.15s",
        }}
      >
        <Box sx={{ px: 1.5, py: 1, bgcolor: "primary.main", color: "primary.contrastText" }}>
          <Typography variant="caption" sx={{ opacity: 0.85, display: "block", lineHeight: 1 }}>
            Feature step
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {d.stepType ? stepDisplayName(d.stepType) : "Choose a step"}
          </Typography>
        </Box>
        <Box sx={{ px: 1.5, py: 1, minHeight: 28 }}>
          {configEntries.length === 0 ? (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {d.stepType ? "No parameters set" : "Click to configure"}
            </Typography>
          ) : (
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", gap: 0.5 }}>
              {configEntries.slice(0, 4).map(([key, value]) => (
                <Chip key={key} size="small" variant="outlined" label={`${key}: ${formatValue(value)}`} />
              ))}
              {configEntries.length > 4 && (
                <Chip size="small" variant="outlined" label={`+${configEntries.length - 4} more`} />
              )}
            </Stack>
          )}
        </Box>
      </Box>
      <Handle type="target" position={Position.Left} style={{ background: "#90a4ae", width: 9, height: 9 }} />
      <Handle type="source" position={Position.Right} style={{ background: "#1976d2", width: 9, height: 9 }} />
      <NodeActions nodeId={id} onAddFrom={d.onAddFrom} onDelete={d.onDelete} />
    </Box>
  );
}

