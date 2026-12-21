import { IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

/**
 * The "+" and trash buttons beside a canvas node, revealed on hover or when the node is
 * selected (see the editor's `.pipeline-node` hover styles). `nodrag` keeps a click on them
 * from starting a drag of the node.
 */
export default function NodeActions({
  nodeId,
  addLabel,
  deleteLabel,
  onAdd,
  onDelete,
}: {
  nodeId: string;
  addLabel: string;
  deleteLabel: string;
  onAdd?: (nodeId: string) => void;
  onDelete?: (nodeId: string) => void;
}) {
  if (!onAdd && !onDelete) return null;
  return (
    <Stack
      className="pipeline-node-actions nodrag"
      spacing={0.5}
      sx={{ position: "absolute", right: -34, top: "50%", transform: "translateY(-50%)" }}
    >
      {onAdd && (
        <Tooltip title={addLabel} placement="right">
          <IconButton
            size="small"
            aria-label={addLabel}
            onClick={(e) => {
              e.stopPropagation();
              onAdd(nodeId);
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
        <Tooltip title={deleteLabel} placement="right">
          <IconButton
            size="small"
            aria-label={deleteLabel}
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
