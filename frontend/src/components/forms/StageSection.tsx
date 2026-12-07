import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDatasetMeasurements } from "../../hooks/useDatasets";
import type {
  DatasetVersion,
  EdaReport,
  EdaSection,
  Measurement,
  PipelinePreview,
  PipelineRecipe,
  PipelineResult,
  PipelineStep,
  PipelineStepSpec,
} from "../../types";
import SchemaFields from "./SchemaFields";

/** Max committed-output rows shown in the stage's result preview. */
const OUTPUT_PREVIEW_LIMIT = 50;

/**
 * Human-readable display metadata for GraFlex cleaning step types (keyed by the raw registry
 * name). GraFlex's step names are terse snake_case identifiers and GraFlex — a data-processing
 * engine — rightly knows nothing about how a UI presents them, so the label + description a user
 * reads live here, in the presentation layer. Unknown/new step types fall back to a prettified
 * version of their raw name (see {@link stepDisplayName}) and no description, so a step added in
 * GraFlex still reads decently until a curated entry is added here.
 */
const STEP_DISPLAY: Record<string, { label: string; description: string }> = {
  replace_sentinels_with_null: {
    label: "Replace sentinel values with null",
    description:
      "Turn a column's declared missing-value sentinels (e.g. -999) into real nulls so later steps don't treat them as readings.",
  },
  drop_duplicate_rows: {
    label: "Drop duplicate rows",
    description: "Remove rows that are identical to another row in every column.",
  },
  drop_duplicate_keys: {
    label: "Drop duplicate keys",
    description:
      "Remove rows that share a primary key with another row (conflicting readings), keeping the first or last.",
  },
  drop_columns: {
    label: "Drop columns",
    description: "Remove the named columns from the cleaned version entirely.",
  },
  drop_rows_missing: {
    label: "Drop rows with missing values",
    description:
      "Drop rows holding a null in any of the named columns (or the schema's non-nullable columns when none are named).",
  },
  fill_missing: {
    label: "Fill missing values",
    description:
      "Fill a column's nulls using the mean, median, mode, a constant, or by carrying a neighbouring value forward/backward.",
  },
  enforce_valid_range: {
    label: "Enforce valid range",
    description:
      "Resolve values outside a column's declared valid range by clipping to the bound, nulling, or dropping the row.",
  },
  handle_outliers: {
    label: "Handle outliers",
    description:
      "Flag statistical outliers from data-driven bounds (IQR, z-score, or quantiles) and clip, null, or drop them.",
  },
  map_unknown_categories: {
    label: "Map unknown categories",
    description:
      "Resolve categorical values outside a column's declared domain by mapping them to a default or nulling them.",
  },
  drop_rows_flagged: {
    label: "Drop flagged rows",
    description:
      "Drop rows that violate their schema's constraints in several columns at once (likely garbage rows).",
  },
  drop_orphaned_foreign_keys: {
    label: "Drop orphaned foreign keys",
    description:
      "Drop rows whose foreign key resolves to no row in another entity's stored version.",
  },
  transform_column: {
    label: "Transform column",
    description:
      "Apply a chain of value transforms to one column (rounding, unit conversion, code remaps, and more).",
  },
  cast_to_declared_types: {
    label: "Cast to declared types",
    description:
      "Cast every column to the type its schema declares, nulling values that will not convert. Best run last.",
  },
};

/** A readable label for a cleaning step type, falling back to a prettified raw name. */
function stepDisplayName(type: string): string {
  if (STEP_DISPLAY[type]) return STEP_DISPLAY[type].label;
  const spaced = type.replace(/_/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A one-line description of a cleaning step type, or empty for an unknown/new type. */
function stepDescription(type: string): string {
  return STEP_DISPLAY[type]?.description ?? "";
}

type StepsQuery = UseQueryResult<PipelineStep[]>;
type RecipeQuery = UseQueryResult<PipelineRecipe | null>;
type PreviewMutation = UseMutationResult<PipelinePreview, unknown, PipelineStepSpec[]>;
type AnalyzeMutation = UseMutationResult<EdaReport, unknown, PipelineStepSpec[]>;
type CommitMutation = UseMutationResult<
  PipelineResult,
  unknown,
  { steps: PipelineStepSpec[]; configName?: string }
>;

interface StageSectionProps {
  datasetId: string;
  /** Heading, e.g. "Cleaning". */
  title: string;
  /** One-line explanation shown under the heading. */
  description: string;
  /** Lowercase noun for the written output, e.g. "cleaned" (used in messages). */
  outputNoun: string;
  /** The version this stage writes, whose committed rows are previewed. */
  outputVersion: DatasetVersion;
  /** The version this stage reads (the recipe's source). */
  sourceVersion: DatasetVersion;
  stepsQuery: StepsQuery;
  /** The recipe last committed for this stage (its applied steps), read back from GraFlex. */
  recipeQuery: RecipeQuery;
  preview: PreviewMutation;
  /** Runs EDA on the potential (uncommitted) result of the current recipe; writes nothing. */
  analyze: AnalyzeMutation;
  commit: CommitMutation;
}

/**
 * One pipeline stage over a dataset's measurement data. It has two modes:
 *
 * - **Read** (default when a recipe has already been committed): the applied steps are shown as
 *   a clear, numbered list that survives a reload (the committed recipe is read back from
 *   GraFlex), with buttons to download the recipe as JSON or edit it.
 * - **Edit** (default when nothing is committed yet): build a recipe of GraFlex steps — add,
 *   remove, reorder, or change a step's params — preview its effect, analyze the data quality of
 *   the potential result (both write nothing), then commit (writes the output version and
 *   persists the recipe). On a successful commit the section flips back to the read view.
 *   Editing happens inline on the page (not in a dialog).
 *
 * Below both modes: the committed output rows.
 */
export default function StageSection({
  datasetId,
  title,
  description,
  outputNoun,
  outputVersion,
  stepsQuery,
  recipeQuery,
  preview,
  analyze,
  commit,
}: StageSectionProps) {
  const [recipe, setRecipe] = useState<PipelineStepSpec[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  // The recipe (serialized) the last Preview was produced from, so we can flag the shown result
  // as stale once the live recipe diverges from it. null = no preview captured yet.
  const [previewRecipe, setPreviewRecipe] = useState<string | null>(null);

  const committed = recipeQuery.data ?? null;
  const committedSteps = useMemo(() => committed?.config?.steps ?? [], [committed]);

  // Seed the editable recipe from the committed one whenever it arrives/changes.
  useEffect(() => {
    setRecipe(committedSteps);
  }, [committedSteps]);

  const outputRows = useDatasetMeasurements(datasetId, OUTPUT_PREVIEW_LIMIT, outputVersion);

  const addStep = (spec: PipelineStepSpec) => {
    if (editIndex !== null) {
      setRecipe((prev) => prev.map((s, i) => (i === editIndex ? spec : s)));
    } else {
      setRecipe((prev) => [...prev, spec]);
    }
    setDialogOpen(false);
    setEditIndex(null);
  };

  const openAddDialog = () => {
    setEditIndex(null);
    setDialogOpen(true);
  };

  const openEditDialog = (index: number) => {
    setEditIndex(index);
    setDialogOpen(true);
  };

  const removeStep = (index: number) => {
    setRecipe((prev) => prev.filter((_, i) => i !== index));
  };

  // Replace the whole recipe with an imported one (already validated by the editor dialog).
  const importRecipe = (steps: PipelineStepSpec[]) => setRecipe(steps);

  const moveStep = (index: number, delta: number) => {
    setRecipe((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const liveRecipe = useMemo(() => JSON.stringify(recipe), [recipe]);
  const previewStale =
    (preview.data != null || analyze.data != null) && previewRecipe !== liveRecipe;

  // One "Preview" runs both the row sample and the data-quality (EDA) report over the recipe's
  // potential result; neither writes anything. They hit separate GraFlex endpoints but are shown
  // together as a single Preview, so we fire and snapshot them as one.
  const runPreview = () => {
    setPreviewRecipe(liveRecipe);
    preview.mutate(recipe);
    analyze.mutate(recipe);
  };
  const runCommit = () =>
    commit.mutate(
      { steps: recipe },
      {
        onSuccess: () => {
          outputRows.refetch();
          recipeQuery.refetch();
          setEditorOpen(false);
        },
      },
    );

  // Open the editor dialog, seeded from whatever is currently committed.
  const openEditor = () => {
    setRecipe(committedSteps);
    preview.reset();
    analyze.reset();
    commit.reset();
    setPreviewRecipe(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setRecipe(committedSteps);
    preview.reset();
    analyze.reset();
    setPreviewRecipe(null);
    setEditorOpen(false);
  };

  const downloadRecipe = () => downloadRecipeJson(title, outputNoun, recipe);
  const downloadCommitted = () => downloadRecipeJson(title, outputNoun, committedSteps);

  return (
    <Card>
      <CardContent>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          {description}
        </Typography>

        {stepsQuery.isLoading && <CircularProgress size={24} />}
        {stepsQuery.isError && <Alert severity="error">Failed to load steps.</Alert>}

        {stepsQuery.data &&
          (editorOpen ? (
            <RecipeEditor
              title={title}
              outputNoun={outputNoun}
              stepsAvailable={stepsQuery.data}
              recipe={recipe}
              preview={preview}
              analyze={analyze}
              commit={commit}
              previewStale={previewStale}
              onClose={closeEditor}
              onAddStep={openAddDialog}
              onEditStep={openEditDialog}
              onRemoveStep={removeStep}
              onMoveStep={moveStep}
              onPreview={runPreview}
              onCommit={runCommit}
              onDownload={downloadRecipe}
              onImport={importRecipe}
            />
          ) : (
            <AppliedRecipe
              steps={committedSteps}
              onEdit={openEditor}
              onDownload={downloadCommitted}
            />
          ))}

        {commit.isSuccess && !editorOpen && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {title} committed — {outputNoun} version written ({commit.data.version}).
          </Alert>
        )}

        {/* Committed output rows */}
        {outputRows.data && outputRows.data.length > 0 && (
          <>
            <Divider sx={{ my: 3 }} />
            <Typography variant="subtitle1" gutterBottom>
              Committed {outputNoun} data{" "}
              <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>
                (showing {outputRows.data.length})
              </Typography>
            </Typography>
            <MeasurementTable rows={outputRows.data} />
          </>
        )}

        <StepDialog
          open={dialogOpen}
          steps={stepsQuery.data ?? []}
          initial={editIndex !== null ? recipe[editIndex] : null}
          onClose={() => {
            setDialogOpen(false);
            setEditIndex(null);
          }}
          onAdd={addStep}
        />
      </CardContent>
    </Card>
  );
}

/**
 * The recipe editor: an inline panel holding the whole build → preview → commit loop, shown in
 * place of the read-only applied recipe while editing. The committed data + data-quality panels
 * stay below it on the page. A per-step {@link StepDialog} opens on top to add or edit a single
 * step.
 */
function RecipeEditor({
  title,
  outputNoun,
  stepsAvailable,
  recipe,
  preview,
  analyze,
  commit,
  previewStale,
  onClose,
  onAddStep,
  onEditStep,
  onRemoveStep,
  onMoveStep,
  onPreview,
  onCommit,
  onDownload,
  onImport,
}: {
  title: string;
  outputNoun: string;
  stepsAvailable: PipelineStep[];
  recipe: PipelineStepSpec[];
  preview: PreviewMutation;
  analyze: AnalyzeMutation;
  commit: CommitMutation;
  previewStale: boolean;
  onClose: () => void;
  onAddStep: () => void;
  onEditStep: (index: number) => void;
  onRemoveStep: (index: number) => void;
  onMoveStep: (index: number, delta: number) => void;
  onPreview: () => void;
  onCommit: () => void;
  onDownload: () => void;
  onImport: (steps: PipelineStepSpec[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<
    { severity: "success" | "warning" | "error"; message: string } | null
  >(null);

  // Clear stale import feedback when the editor opens (mounts).
  useEffect(() => {
    setImportFeedback(null);
  }, []);

  // Parse an exported recipe file, keep only steps whose type GraFlex still offers (dropping
  // unknown ones with a warning), and replace the editor's recipe. GraFlex's Preview/Commit
  // still validate each step's params, so we only guard the step type here.
  const handleImportFile = async (file: File) => {
    setImportFeedback(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setImportFeedback({ severity: "error", message: "Not a valid JSON file." });
      return;
    }
    const rawSteps = (parsed as { steps?: unknown })?.steps;
    if (!Array.isArray(rawSteps)) {
      setImportFeedback({ severity: "error", message: "No steps found in that file." });
      return;
    }
    const known = new Set(stepsAvailable.map((s) => s.name));
    const kept: PipelineStepSpec[] = [];
    const dropped: string[] = [];
    for (const step of rawSteps) {
      const type = (step as { type?: unknown })?.type;
      if (typeof type !== "string") continue;
      const config = (step as { config?: unknown }).config;
      if (known.has(type)) {
        kept.push({ type, config: (config ?? {}) as Record<string, unknown> });
      } else {
        dropped.push(type);
      }
    }
    onImport(kept);
    if (dropped.length > 0) {
      setImportFeedback({
        severity: "warning",
        message: `Imported ${kept.length} step(s); skipped unknown: ${dropped.join(", ")}.`,
      });
    } else {
      setImportFeedback({
        severity: "success",
        message: `Imported ${kept.length} step(s).`,
      });
    }
  };

  return (
    <Box
      sx={{
        borderRadius: 1,
        border: "1px solid",
        borderColor: "divider",
        p: 2,
        mb: 1,
      }}
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
        Edit {title.toLowerCase()} recipe
      </Typography>
      <Box>
        {stepsAvailable.length === 0 && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Failed to load steps.
          </Alert>
        )}

        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Steps{" "}
          <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>
            (run top to bottom)
          </Typography>
        </Typography>

        {/* The ordered step list — each step a clear card with reorder/edit/remove actions. */}
        <Stack spacing={1.5} sx={{ mb: 2 }}>
          {recipe.length === 0 && (
            <Box
              sx={{
                p: 3,
                borderRadius: 1,
                border: "1px dashed",
                borderColor: "divider",
                textAlign: "center",
              }}
            >
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                No steps yet — add one to start building the recipe.
              </Typography>
            </Box>
          )}
          {recipe.map((spec, index) => (
            <Box
              key={index}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Chip size="small" label={index + 1} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {stepDisplayName(spec.type)}
                </Typography>
                <Box sx={{ flexGrow: 1 }} />
                <IconButton
                  size="small"
                  onClick={() => onMoveStep(index, -1)}
                  disabled={index === 0}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={() => onMoveStep(index, 1)}
                  disabled={index === recipe.length - 1}
                >
                  <ArrowDownwardIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" onClick={() => onEditStep(index)}>
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" onClick={() => onRemoveStep(index)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
              {Object.keys(spec.config).length > 0 && (
                <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", mt: 1, gap: 0.5 }}>
                  {Object.entries(spec.config).map(([key, value]) => (
                    <Chip
                      key={key}
                      size="small"
                      variant="outlined"
                      label={`${key}: ${formatCell(value)}`}
                    />
                  ))}
                </Stack>
              )}
            </Box>
          ))}
        </Stack>

        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }}>
          <Button startIcon={<AddIcon />} onClick={onAddStep}>
            Add step
          </Button>
          <Button
            variant="outlined"
            onClick={onPreview}
            disabled={preview.isPending || analyze.isPending}
          >
            {preview.isPending || analyze.isPending ? "Previewing…" : "Preview"}
          </Button>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={onDownload}
            disabled={recipe.length === 0}
          >
            Export
          </Button>
          <Button
            variant="outlined"
            startIcon={<UploadIcon />}
            onClick={() => fileInputRef.current?.click()}
          >
            Import
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = ""; // allow re-importing the same file
            }}
          />
        </Stack>

        {importFeedback && (
          <Alert severity={importFeedback.severity} sx={{ mb: 2 }}>
            {importFeedback.message}
          </Alert>
        )}

        {commit.isError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Commit failed — check the step settings.
          </Alert>
        )}

        {/* Preview — the recipe's potential result: data quality first, then the first rows. */}
        {(preview.isError || analyze.isError || preview.data || analyze.data) && (
          <Box
            sx={{
              mb: 2,
              p: 2,
              borderRadius: 1,
              border: "1px solid",
              borderColor: "info.light",
              borderLeft: "4px solid",
              borderLeftColor: "info.main",
              bgcolor: "action.hover",
            }}
          >
            <Typography variant="h6" sx={{ color: "info.main", mb: 1 }}>
              Preview
            </Typography>
            {(preview.isError || analyze.isError) && (
              <Alert severity="error" sx={{ mb: 2 }}>
                Preview failed — check the step settings.
              </Alert>
            )}
            {previewStale && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                The recipe changed since this preview ran — re-run Preview to see the current result.
              </Alert>
            )}
            {analyze.data && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle1" sx={{ color: "secondary.main", fontWeight: 600, mb: 1 }}>
                  Data quality
                </Typography>
                <AnalyzeResult report={analyze.data} />
              </Box>
            )}
            {preview.data && (
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                  First rows of the {outputNoun} result
                </Typography>
                <PreviewSample data={preview.data} />
              </Box>
            )}
          </Box>
        )}
      </Box>
      <Divider sx={{ my: 2 }} />
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", flexWrap: "wrap", gap: 1 }}>
        <Button color="inherit" onClick={onClose} disabled={commit.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={onCommit}
          disabled={commit.isPending}
        >
          {commit.isPending ? "Committing…" : "Commit"}
        </Button>
      </Stack>
    </Box>
  );
}

/**
 * The applied (committed) recipe shown as a clear, numbered list, with buttons to edit the
 * recipe or download it as JSON. When nothing has been committed yet it shows an empty state
 * that invites building the first recipe. This is the stage's on-page read view; editing happens
 * inline in {@link RecipeEditor}.
 */
function AppliedRecipe({
  steps,
  onEdit,
  onDownload,
}: {
  steps: PipelineStepSpec[];
  onEdit: () => void;
  onDownload: () => void;
}) {
  const hasSteps = steps.length > 0;
  return (
    <Box sx={{ mb: 1 }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", mb: 1.5, flexWrap: "wrap" }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Applied steps
        </Typography>
        {hasSteps && <Chip size="small" color="success" variant="outlined" label="Committed" />}
        <Box sx={{ flexGrow: 1 }} />
        <Button size="small" startIcon={<EditIcon />} onClick={onEdit}>
          {hasSteps ? "Edit" : "Build recipe"}
        </Button>
        {hasSteps && (
          <Button size="small" startIcon={<DownloadIcon />} onClick={onDownload}>
            Export
          </Button>
        )}
      </Stack>
      {!hasSteps ? (
        <Box
          sx={{
            p: 3,
            borderRadius: 1,
            border: "1px dashed",
            borderColor: "divider",
            textAlign: "center",
          }}
        >
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No recipe committed yet — click “Build recipe” to add steps, preview, and commit.
          </Typography>
        </Box>
      ) : (
        <Stack spacing={1} sx={{}}>
          {steps.map((spec, index) => (
            <Box
              key={index}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "action.hover",
              }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Chip size="small" label={index + 1} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {stepDisplayName(spec.type)}
                </Typography>
              </Stack>
              {Object.keys(spec.config).length > 0 && (
                <Stack
                  direction="row"
                  spacing={0.5}
                  sx={{ flexWrap: "wrap", mt: 1, gap: 0.5 }}
                >
                  {Object.entries(spec.config).map(([key, value]) => (
                    <Chip
                      key={key}
                      size="small"
                      variant="outlined"
                      label={`${key}: ${formatCell(value)}`}
                    />
                  ))}
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}

/** Serialize the current recipe to a JSON file and trigger a client-side download. */
function downloadRecipeJson(title: string, outputNoun: string, steps: PipelineStepSpec[]) {
  const payload = {
    stage: title,
    output: outputNoun,
    steps,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${outputNoun}-recipe.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** The first rows of a preview's transformed sample (no per-step deltas). */
function PreviewSample({ data }: { data: PipelinePreview }) {
  const sampleColumns = data.sample.length > 0 ? Object.keys(data.sample[0]) : [];
  if (sampleColumns.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        No rows to show.
      </Typography>
    );
  }
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {sampleColumns.map((c) => (
              <TableCell key={c}>{c}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {data.sample.slice(0, 10).map((row, i) => (
            <TableRow key={i}>
              {sampleColumns.map((c) => (
                <TableCell key={c}>{formatCell(row[c])}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/**
 * The data-quality report for the potential (uncommitted) result of the current recipe.
 * GraFlex ran the recipe in memory and analysed the result — nothing was written. Rendered
 * with the same {@link SectionSummary} the committed EDA uses, so it reads consistently.
 */
function AnalyzeResult({ report }: { report: EdaReport }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
        {report.row_count} rows (nothing written)
      </Typography>
      <Stack spacing={1}>
        {report.sections.map((section) => (
          <SectionSummary key={section.title} section={section} />
        ))}
      </Stack>
    </Box>
  );
}

/** A wide measurement table (station, timestamp, one column per measurement type). */
function MeasurementTable({ rows }: { rows: Measurement[] }) {
  const types = useMemo(() => {
    const set = new Set<string>();
    for (const m of rows) {
      for (const type of Object.keys(m.values)) set.add(type);
    }
    return Array.from(set).sort();
  }, [rows]);

  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Station ID</TableCell>
            <TableCell>Timestamp</TableCell>
            {types.map((t) => (
              <TableCell key={t} align="right">
                {t}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((m, i) => (
            <TableRow key={`${m.stationExternalId}-${m.timestamp ?? i}`}>
              <TableCell>{m.stationExternalId}</TableCell>
              <TableCell>
                {m.timestamp ? new Date(m.timestamp).toLocaleString() : "—"}
              </TableCell>
              {types.map((t) => (
                <TableCell key={t} align="right">
                  {m.values[t] ?? "—"}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/** The step-picker dialog: choose a step and fill its params from its JSON Schema. When an
 * {@code initial} step is given the dialog opens pre-filled to edit it in place; otherwise it
 * adds a new step. */
function StepDialog({
  open,
  steps,
  initial,
  onClose,
  onAdd,
}: {
  open: boolean;
  steps: PipelineStep[];
  initial: PipelineStepSpec | null;
  onClose: () => void;
  onAdd: (spec: PipelineStepSpec) => void;
}) {
  const [selected, setSelected] = useState("");
  const [config, setConfig] = useState<Record<string, unknown>>({});

  const isEdit = initial !== null;

  // Seed (or clear) the form each time the dialog opens, from the step being edited if any.
  useEffect(() => {
    if (!open) return;
    setSelected(initial?.type ?? "");
    setConfig(initial?.config ?? {});
  }, [open, initial]);

  const selectedSchema = useMemo(
    () => steps.find((s) => s.name === selected)?.schema ?? {},
    [steps, selected],
  );

  const choose = (name: string) => {
    setSelected(name);
    setConfig({});
  };

  const confirm = () => {
    if (!selected) return;
    // Drop undefined values so GraFlex gets only the params the user set.
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(config)) {
      if (v !== undefined) clean[k] = v;
    }
    onAdd({ type: selected, config: clean });
    setSelected("");
    setConfig({});
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isEdit ? "Edit step" : "Add a step"}</DialogTitle>
      <DialogContent>
        <TextField
          select
          size="small"
          fullWidth
          label="Step"
          value={selected}
          onChange={(e) => choose(e.target.value)}
          sx={{ mt: 1 }}
        >
          {steps.map((s) => (
            <MenuItem key={s.name} value={s.name}>
              {stepDisplayName(s.name)}
            </MenuItem>
          ))}
        </TextField>
        {selected && stepDescription(selected) && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5 }}>
            {stepDescription(selected)}
          </Typography>
        )}
        {selected && (
          <SchemaFields schema={selectedSchema} value={config} onChange={setConfig} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={confirm} disabled={!selected}>
          {isEdit ? "Save" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * A readable summary of one EDA section: its scalar values as chips, any notes, and its
 * tables. Short, high-signal tables (outlier bounds, freshness) render inline; wide or long
 * ones (flagged-row samples, time gaps) are tucked behind a per-table expander so a
 * two-column before/after panel stays scannable. Empty tables are omitted, so a clean "after"
 * version visibly drops the problem tables a dirty "before" showed.
 */
function SectionSummary({ section }: { section: EdaSection }) {
  const valueEntries = Object.entries(section.values);
  const tableEntries = Object.entries(section.tables).filter(
    ([name, rows]) => rows.length > 0 && !HIDDEN_EDA_TABLES.has(name),
  );
  return (
    <Box sx={{ mb: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {section.title}
      </Typography>
      {valueEntries.length > 0 && (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", mt: 0.5 }}>
          {valueEntries.map(([key, value]) => (
            <Chip
              key={key}
              size="small"
              variant="outlined"
              label={`${key}: ${formatCell(value)}`}
            />
          ))}
        </Stack>
      )}
      {section.notes.map((note, i) => (
        <Typography key={i} variant="caption" sx={{ color: "text.secondary", display: "block" }}>
          {note}
        </Typography>
      ))}
      {tableEntries.map(([name, rows]) =>
        INLINE_EDA_TABLES.has(name) ? (
          <Box key={name} sx={{ mt: 1 }}>
            <EdaTable rows={rows} />
          </Box>
        ) : (
          <CollapsibleTable key={name} label={edaTableLabel(name)} rows={rows} />
        ),
      )}
    </Box>
  );
}

/** EDA tables shown inline (short + high-signal); every other table is collapsed by default. */
const INLINE_EDA_TABLES = new Set(["outlier_bounds"]);

/**
 * EDA tables never rendered: the Overview `info` (dtype/null grid — leaves a confusing ghost
 * column for a dropped-but-emptied measurement), `describe` (pandas summary whose per-column
 * labels are absent in the JSON, so it reads as an unlabeled grid of numbers), and `freshness`
 * (per-station staleness, but unlabeled rows of raw ISO duration codes — noise when all fresh).
 */
const HIDDEN_EDA_TABLES = new Set(["info", "describe", "freshness"]);

/** A friendlier label for a known EDA table key, falling back to the raw key. */
function edaTableLabel(name: string): string {
  const labels: Record<string, string> = {
    outlier_bounds: "Outlier bounds",
    stuck_value_runs: "Stuck-value runs",
    gaps: "Time gaps",
    duplicate_primary_keys: "Duplicate keys",
    flagged_rows: "Flagged rows",
  };
  return labels[name] ?? name;
}

/** A table tucked behind an expander, labeled with its row count. */
function CollapsibleTable({
  label,
  rows,
}: {
  label: string;
  rows: Record<string, unknown>[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ mt: 1 }}>
      <Button
        size="small"
        onClick={() => setOpen((v) => !v)}
        endIcon={
          <ExpandMoreIcon
            fontSize="small"
            sx={{ transform: open ? "rotate(180deg)" : "none", transition: "0.2s" }}
          />
        }
        sx={{ textTransform: "none", color: "text.secondary", px: 0.5 }}
      >
        {label} ({rows.length})
      </Button>
      <Collapse in={open} unmountOnExit>
        <EdaTable rows={rows} />
      </Collapse>
    </Box>
  );
}

/** Renders EDA table records as a compact MUI table, columns taken from the first row. */
function EdaTable({ rows }: { rows: Record<string, unknown>[] }) {
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  if (columns.length === 0) return null;
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((c) => (
              <TableCell key={c}>{c}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              {columns.map((c) => (
                <TableCell key={c}>{formatCell(row[c])}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/** Render a cell value compactly: numbers rounded, null as a dash, objects as JSON. */
function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(3);
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
