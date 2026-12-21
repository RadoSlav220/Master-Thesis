import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Box, Typography } from "@mui/material";
import type { RecipeRef } from "../../types";
import NodeActions from "./NodeActions";

export interface InputNodeData {
  /** The input's label: its dataset's name (numbered when one dataset feeds several inputs). */
  datasetName: string | null;
  cleaning: RecipeRef | null;
  features: RecipeRef | null;
  color: string;
  /** Open the add-block menu from this node (wired by the editor). */
  onAdd?: (nodeId: string) => void;
  /** Delete this node (wired by the editor). */
  onDelete?: (nodeId: string) => void;
  [key: string]: unknown;
}

const ref = (r: RecipeRef | null) => (r ? `${r.name}@${r.version}` : null);

/**
 * A pipeline input on the canvas, drawn as a database cylinder: the dataset, with the cleaning
 * and feature recipes applied to it listed underneath. Drag from its handle to a
 * `data`/`points` block to make that block read it.
 */
export default function InputNode({ id, data, selected }: NodeProps) {
  const d = data as InputNodeData;
  const color = d.color;
  const lines: [string, string | null, boolean][] = [
    ["dataset", d.datasetName, true],
    ["cleaning", ref(d.cleaning), false],
    ["features", ref(d.features), false],
  ];
  return (
    <Box className="pipeline-node" sx={{ width: 170, textAlign: "center", position: "relative" }}>
      {/* The cylinder */}
      <Box
        sx={{
          position: "relative",
          width: 88,
          height: 72,
          mx: "auto",
          mt: "11px",
          borderRadius: "0 0 44px 44px / 0 0 14px 14px",
          border: `2.5px solid ${color}`,
          borderTop: "none",
          boxShadow: selected ? `0 0 0 3px ${color}44` : "0 2px 6px rgba(0,0,0,0.12)",
          bgcolor: "#fff",
          transition: "box-shadow 0.15s",
        }}
      >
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
            <Box key={i} sx={{ width: 7, height: 7, borderRadius: "50%", border: `1.5px solid ${color}`, mx: "auto" }} />
          ))}
        </Box>
      </Box>

      {/* The dataset, and the recipes applied to it */}
      <Box
        sx={{
          position: "relative",
          mt: 1,
          mx: "auto",
          px: 1,
          py: 0.5,
          borderRadius: 1,
          border: `1.5px solid ${color}`,
          bgcolor: "#fff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        }}
      >
        {lines.map(([label, value, required]) => (
          <Typography
            key={label}
            variant="caption"
            sx={{
              display: "block",
              lineHeight: 1.35,
              fontSize: label === "dataset" ? 12 : 11,
              fontWeight: label === "dataset" ? 700 : 400,
              color: value ? "text.primary" : required ? "error.main" : "text.disabled",
              wordBreak: "break-word",
            }}
          >
            {label}: {value ?? (label === "dataset" ? "none" : required ? "not chosen" : "none")}
          </Typography>
        ))}
        {/* Invisible anchor the arrows leave from; links are set via "+" and the block panel. */}
        <Handle type="source" position={Position.Right} isConnectable={false} style={{ opacity: 0, pointerEvents: "none" }} />
      </Box>
      <NodeActions
        nodeId={id}
        addLabel="Add a block that reads this input"
        deleteLabel="Delete input"
        onAdd={d.onAdd}
        onDelete={d.onDelete}
      />
    </Box>
  );
}
