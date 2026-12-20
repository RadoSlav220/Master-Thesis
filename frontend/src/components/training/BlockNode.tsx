import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import { formatCell } from "../recipe/format";

export interface BlockNodeData {
  kind: string;
  name: string;
  order: number;
  /** The pipeline input a data/points block reads (its display name). */
  inputLabel?: string | null;
  /** A few set fields, shown as chips. */
  summary: [string, unknown][];
  flagged: boolean;
  [key: string]: unknown;
}

/** Colour per block role: entering nodes, processing them, reading predictions out. */
const ROLE: Record<string, { label: string; color: string }> = {
  data: { label: "Input", color: "#0277bd" },
  points: { label: "Input", color: "#0277bd" },
  union: { label: "Combine", color: "#6a1b9a" },
  project: { label: "Process", color: "#2e7d32" },
  select: { label: "Process", color: "#2e7d32" },
  graph: { label: "Process", color: "#2e7d32" },
  time: { label: "Process", color: "#2e7d32" },
  view: { label: "Output", color: "#e65100" },
  dataview: { label: "Output", color: "#e65100" },
  head: { label: "Output", color: "#e65100" },
  loss: { label: "Objective", color: "#c62828" },
};

/** One GraFlex training block on the canvas: kind, name, order, and a few of its settings. */
export default function BlockNode({ data, selected }: NodeProps) {
  const d = data as BlockNodeData;
  const role = ROLE[d.kind] ?? { label: "Block", color: "#455a64" };
  return (
    <Box sx={{ width: 210 }}>
      <Box
        sx={{
          borderRadius: 2,
          border: "1.5px solid",
          borderColor: d.flagged ? "error.main" : selected ? role.color : "divider",
          bgcolor: "#fff",
          boxShadow: selected ? `0 0 0 3px ${role.color}33` : "0 2px 8px rgba(0,0,0,0.10)",
          overflow: "hidden",
        }}
      >
        <Box sx={{ px: 1.5, py: 0.75, bgcolor: role.color, color: "#fff" }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Typography variant="caption" sx={{ opacity: 0.9, lineHeight: 1.2 }}>
              {role.label} · {d.kind}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.9, lineHeight: 1.2 }}>
              #{d.order}
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {d.name || "unnamed"}
          </Typography>
        </Box>
        <Box sx={{ px: 1.5, py: 1, minHeight: 26 }}>
          {d.inputLabel !== undefined && (
            <Typography variant="caption" sx={{ display: "block", color: d.inputLabel ? "text.primary" : "error.main" }}>
              {d.inputLabel ? `reads “${d.inputLabel}”` : "no input chosen"}
            </Typography>
          )}
          {d.summary.length === 0 && d.inputLabel === undefined ? (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Defaults
            </Typography>
          ) : (
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
              {d.summary.slice(0, 4).map(([key, value]) => (
                <Chip key={key} size="small" variant="outlined" label={`${key}: ${formatCell(value)}`} />
              ))}
            </Stack>
          )}
        </Box>
      </Box>
      <Handle type="target" position={Position.Left} style={{ background: "#90a4ae", width: 9, height: 9 }} />
      <Handle type="source" position={Position.Right} style={{ background: role.color, width: 9, height: 9 }} />
    </Box>
  );
}
