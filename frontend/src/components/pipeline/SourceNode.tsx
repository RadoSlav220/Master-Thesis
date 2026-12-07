import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

/** The accent colors cycled across source cylinders, echoing docs/pipeline_shema.png. */
const SOURCE_COLORS = ["#2e7d32", "#1976d2", "#c62828", "#6a1b9a", "#ef6c00"];

export interface SourceNodeData {
  datasetId?: string;
  label?: string;
  /** Index used to pick the accent color, so cylinders look distinct like the sketch. */
  colorIndex?: number;
  /** Spawn a feature node connected downstream of this node (wired by the editor). */
  onAddFrom?: (nodeId: string) => void;
  /** Delete this node and its edges (wired by the editor). */
  onDelete?: (nodeId: string) => void;
  [key: string]: unknown;
}

/**
 * A pipeline source: a cleaned dataset, drawn as a database cylinder (colored rim + dots) with a
 * single output handle on the right. These are the starting points of the DAG. Hovering (or
 * selecting) reveals a "+" to grow a feature step from here.
 */
export default function SourceNode({ id, data, selected }: NodeProps) {
  const d = data as SourceNodeData;
  const color = SOURCE_COLORS[(d.colorIndex ?? 0) % SOURCE_COLORS.length];
  return (
    <Box
      className="pipeline-node"
      sx={{ width: 120, textAlign: "center", position: "relative" }}
    >
      {/* The cylinder */}
      <Box
        sx={{
          position: "relative",
          width: 88,
          height: 72,
          mx: "auto",
          borderRadius: "0 0 44px 44px / 0 0 14px 14px",
          border: `2.5px solid ${color}`,
          borderTop: "none",
          boxShadow: selected ? `0 0 0 3px ${color}44` : "0 2px 6px rgba(0,0,0,0.12)",
          bgcolor: "#fff",
          transition: "box-shadow 0.15s",
        }}
      >
        {/* Top ellipse */}
        <Box
          sx={{
            position: "absolute",
            top: -11,
            left: -2.5,
            right: -2.5,
            height: 22,
            borderRadius: "50%",
            border: `2.5px solid ${color}`,
            bgcolor: "#fff",
          }}
        />
        {/* Dots, like stored records */}
        <Box
          sx={{
            position: "absolute",
            top: 20,
            left: 0,
            right: 0,
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "5px",
            px: 2,
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Box
              key={i}
              sx={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                border: `1.5px solid ${color}`,
                mx: "auto",
              }}
            />
          ))}
        </Box>
      </Box>
      <Box
        sx={{
          mt: 1,
          mx: "auto",
          maxWidth: 140,
          px: 1,
          py: 0.5,
          borderRadius: 1,
          border: `1.5px solid ${color}`,
          bgcolor: "#fff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        }}
      >
        <Typography
          variant="caption"
          sx={{ display: "block", color, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, lineHeight: 1, fontSize: 9 }}
        >
          Dataset
        </Typography>
        <Typography
          variant="body2"
          title={d.label ?? "Dataset"}
          sx={{ fontWeight: 700, color: "text.primary", lineHeight: 1.2, wordBreak: "break-word" }}
        >
          {d.label ?? "Dataset"}
        </Typography>
      </Box>
      <Handle type="source" position={Position.Right} style={{ background: color, width: 9, height: 9 }} />
      <NodeActions nodeId={id} onAddFrom={d.onAddFrom} onDelete={d.onDelete} />
    </Box>
  );
}

/**
 * The hover affordances pinned to a node's right edge: a "+" to grow a feature step downstream
 * and a trash button to delete the node. Shown on hover (via the `.pipeline-node:hover` rule
 * injected by the editor) or when the node is selected.
 */
export function NodeActions({
  nodeId,
  onAddFrom,
  onDelete,
}: {
  nodeId: string;
  onAddFrom?: (nodeId: string) => void;
  onDelete?: (nodeId: string) => void;
}) {
  if (!onAddFrom && !onDelete) return null;
  return (
    <Stack
      className="pipeline-add-btn nodrag"
      spacing={0.5}
      sx={{
        position: "absolute",
        right: -34,
        top: "50%",
        transform: "translateY(-50%)",
      }}
    >
      {onAddFrom && (
        <Tooltip title="Add feature step from here" placement="right">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onAddFrom(nodeId);
            }}
            sx={{
              bgcolor: "primary.main",
              color: "primary.contrastText",
              width: 24,
              height: 24,
              boxShadow: 2,
              "&:hover": { bgcolor: "primary.dark" },
            }}
          >
            <AddIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      )}
      {onDelete && (
        <Tooltip title="Delete node" placement="right">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(nodeId);
            }}
            sx={{
              bgcolor: "error.main",
              color: "error.contrastText",
              width: 24,
              height: 24,
              boxShadow: 2,
              "&:hover": { bgcolor: "error.dark" },
            }}
          >
            <DeleteIcon sx={{ fontSize: 15 }} />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}
