import { Box, Button, Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import EditIcon from "@mui/icons-material/Edit";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PipelineStepSpec } from "../../types";
import { stepDisplayName } from "../../utils/stepDisplay";
import { formatCell } from "./format";

/** Ids for the sortable list: a step's position (stable for the length of one drag). */
const idOf = (index: number) => `step-${index}`;

/**
 * A recipe's ordered steps as numbered cards (run top to bottom), each showing its params.
 *
 * With the edit callbacks given, a card can be dragged by its grip to reorder (mouse, touch,
 * or keyboard: focus the grip, Space, arrow keys, Space), edited, and removed; and a "+"
 * appears on hover (or keyboard focus) above the first card and below every card, inserting a
 * step right there. Without them the list is read-only. Steps listed in `flagged` (by
 * position) are outlined as a warning — e.g. they name columns the reference dataset lacks.
 */
export default function StepList({
  steps,
  flagged,
  emptyText = "No steps yet — add one to start building the recipe.",
  onReorder,
  onInsert,
  onEdit,
  onRemove,
}: {
  steps: PipelineStepSpec[];
  flagged?: Set<number>;
  emptyText?: string;
  /** Move the step at `from` to position `to`. */
  onReorder?: (from: number, to: number) => void;
  /** Open the step dialog to insert a new step at position `at`. */
  onInsert?: (at: number) => void;
  onEdit?: (index: number) => void;
  onRemove?: (index: number) => void;
}) {
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a click on the grip is still a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (steps.length === 0) {
    return (
      <Box sx={{ p: 3, borderRadius: 1, border: "1px dashed", borderColor: "divider", textAlign: "center" }}>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: onInsert ? 1.5 : 0 }}>
          {emptyText}
        </Typography>
        {onInsert && (
          <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => onInsert(0)}>
            Add step
          </Button>
        )}
      </Box>
    );
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !onReorder) return;
    const ids = steps.map((_, i) => idOf(i));
    onReorder(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={steps.map((_, i) => idOf(i))} strategy={verticalListSortingStrategy}>
        <Box>
          {onInsert && <InsertButton label="Add a step before the first" onClick={() => onInsert(0)} edge />}
          {steps.map((spec, index) => (
            <SortableStep
              key={idOf(index)}
              id={idOf(index)}
              index={index}
              spec={spec}
              flagged={flagged?.has(index) ?? false}
              draggable={!!onReorder}
              onInsertAfter={onInsert ? () => onInsert(index + 1) : undefined}
              onEdit={onEdit ? () => onEdit(index) : undefined}
              onRemove={onRemove ? () => onRemove(index) : undefined}
            />
          ))}
        </Box>
      </SortableContext>
    </DndContext>
  );
}

/** One step card; the "+" below it shows while the card is hovered. */
function SortableStep({
  id,
  index,
  spec,
  flagged,
  draggable,
  onInsertAfter,
  onEdit,
  onRemove,
}: {
  id: string;
  index: number;
  spec: PipelineStepSpec;
  flagged: boolean;
  draggable: boolean;
  onInsertAfter?: () => void;
  onEdit?: () => void;
  onRemove?: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !draggable,
  });
  return (
    <Box
      ref={setNodeRef}
      sx={{
        transform: CSS.Transform.toString(transform),
        transition,
        position: "relative",
        zIndex: isDragging ? 2 : "auto",
        // Hovering a card reveals the "+" below it (and, for the first card, the one above).
        "&:hover .step-insert, & .step-insert:focus-visible": { opacity: 1 },
      }}
      className={index === 0 ? "step-first" : undefined}
    >
      <Box
        sx={{
          p: 1.5,
          borderRadius: 1,
          border: "1px solid",
          borderColor: flagged ? "warning.main" : "divider",
          bgcolor: "background.paper",
          boxShadow: isDragging ? 6 : 0,
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {draggable && (
            <Tooltip title="Drag to reorder">
              <IconButton
                ref={setActivatorNodeRef}
                size="small"
                aria-label={`Reorder step ${index + 1}`}
                sx={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none", ml: -0.75 }}
                {...attributes}
                {...listeners}
              >
                <DragIndicatorIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Chip size="small" label={index + 1} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {stepDisplayName(spec.type)}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          {onEdit && (
            <IconButton size="small" aria-label="Edit step" onClick={onEdit}>
              <EditIcon fontSize="small" />
            </IconButton>
          )}
          {onRemove && (
            <IconButton size="small" aria-label="Remove step" onClick={onRemove}>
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
      {onInsertAfter ? (
        <InsertButton label={`Add a step after step ${index + 1}`} onClick={onInsertAfter} />
      ) : (
        <Box sx={{ height: 12 }} />
      )}
    </Box>
  );
}

/**
 * The hover "+" that inserts a step at its place. It takes the gap between cards, so the list
 * keeps even spacing whether or not it is visible. `edge` is the one above the first card,
 * revealed by hovering that card.
 */
function InsertButton({ label, onClick, edge = false }: { label: string; onClick: () => void; edge?: boolean }) {
  return (
    <Box
      sx={{
        height: 24,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        // The top "+" shows when the first card (its next sibling) is hovered, or itself is.
        ...(edge && {
          "&:hover .step-insert, &:has(+ .step-first:hover) .step-insert, & .step-insert:focus-visible": { opacity: 1 },
        }),
      }}
    >
      <Tooltip title={label}>
        <IconButton
          className="step-insert"
          size="small"
          aria-label={label}
          onClick={onClick}
          sx={{
            opacity: 0,
            transition: "opacity 0.12s",
            width: 22,
            height: 22,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            boxShadow: 1,
            "&:hover": { bgcolor: "primary.dark", opacity: 1 },
          }}
        >
          <AddIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
