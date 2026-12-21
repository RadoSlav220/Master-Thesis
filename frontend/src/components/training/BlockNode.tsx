import { Handle, Position, type NodeProps } from "@xyflow/react";
import NodeActions from "./NodeActions";
import { blockRole } from "./spec";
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
  /** Required settings still empty (shown in red until filled). */
  missing: string[];
  /** Open the add-block menu from this node (wired by the editor). */
  onAdd?: (nodeId: string) => void;
  /** Delete this node (wired by the editor). */
  onDelete?: (nodeId: string) => void;
  [key: string]: unknown;
}

/** One GraFlex training block on the canvas: kind, name, order, and a few of its settings. */
export default function BlockNode({ id, data, selected }: NodeProps) {
  const d = data as BlockNodeData;
  const role = blockRole(d.kind);
  return (
    <Box className="pipeline-node" sx={{ width: 210, position: "relative" }}>
      <Box
        sx={{
          borderRadius: 2,
          border: "1.5px solid",
          borderColor: d.flagged ? "error.main" : selected ? role.color : d.missing.length ? "error.light" : "divider",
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
          {d.missing.length > 0 && (
            <Typography variant="caption" sx={{ display: "block", color: "error.main", fontWeight: 600 }}>
              needs: {d.missing.join(", ")}
            </Typography>
          )}
          {d.inputLabel !== undefined && (
            <Typography variant="caption" sx={{ display: "block", color: d.inputLabel ? "text.primary" : "error.main" }}>
              {d.inputLabel ? `reads “${d.inputLabel}”` : "no input chosen"}
            </Typography>
          )}
          {d.summary.length === 0 && d.inputLabel === undefined && d.missing.length === 0 ? (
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
      {/* Invisible anchors the arrows attach to; links are set via "+" and the side panel. */}
      <Handle type="target" position={Position.Left} isConnectable={false} style={{ opacity: 0, pointerEvents: "none" }} />
      <Handle type="source" position={Position.Right} isConnectable={false} style={{ opacity: 0, pointerEvents: "none" }} />
      <NodeActions nodeId={id} addLabel="Add a block after this one" deleteLabel="Delete block" onAdd={d.onAdd} onDelete={d.onDelete} />
    </Box>
  );
}
