import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Box, Typography } from "@mui/material";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import { NodeActions } from "./SourceNode";

export interface MergeNodeData {
  label?: string;
  /** Spawn a feature node connected downstream of this node (wired by the editor). */
  onAddFrom?: (nodeId: string) => void;
  /** Delete this node and its edges (wired by the editor). */
  onDelete?: (nodeId: string) => void;
  [key: string]: unknown;
}

/**
 * A merge node: combines two or more upstream nodes (datasets or feature states) into one. It is
 * not a feature step — it only joins its inputs. A left target handle accepts the incoming edges;
 * a right source handle lets feature steps be chained off the combined result.
 */
export default function MergeNode({ id, data, selected }: NodeProps) {
  const d = data as MergeNodeData;
  return (
    <Box className="pipeline-node" sx={{ width: 150, position: "relative" }}>
      <Box
        sx={{
          px: 1.5,
          py: 1.25,
          borderRadius: 2,
          border: "1.5px solid",
          borderColor: selected ? "secondary.main" : "secondary.light",
          bgcolor: "secondary.main",
          color: "secondary.contrastText",
          boxShadow: selected ? "0 0 0 3px rgba(156,39,176,0.22)" : "0 2px 8px rgba(0,0,0,0.12)",
          display: "flex",
          alignItems: "center",
          gap: 1,
          transition: "box-shadow 0.15s, border-color 0.15s",
        }}
      >
        <CallMergeIcon sx={{ fontSize: 20 }} />
        <Box>
          <Typography variant="caption" sx={{ opacity: 0.85, display: "block", lineHeight: 1 }}>
            Combine
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {d.label ?? "Merge"}
          </Typography>
        </Box>
      </Box>
      <Handle type="target" position={Position.Left} style={{ background: "#90a4ae", width: 9, height: 9 }} />
      <Handle type="source" position={Position.Right} style={{ background: "#9c27b0", width: 9, height: 9 }} />
      <NodeActions nodeId={id} onAddFrom={d.onAddFrom} onDelete={d.onDelete} />
    </Box>
  );
}
