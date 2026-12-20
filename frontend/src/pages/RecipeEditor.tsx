import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ConfirmDialog from "../components/common/ConfirmDialog";
import PageHeader from "../components/common/PageHeader";
import { errorMessage } from "../components/recipe/format";
import { AnalyzeResult, ColumnWarnings, PreviewSample } from "../components/recipe/PreviewResults";
import { downloadRecipeJson, parseRecipeFile } from "../components/recipe/recipeFile";
import RecipeRefPicker from "../components/recipe/RecipeRefPicker";
import type { StageDefinition } from "../components/recipe/stages";
import StepDialog from "../components/recipe/StepDialog";
import StepList from "../components/recipe/StepList";
import {
  useAnalyzeClean,
  useCleaningSteps,
  useDatasets,
  useFeatureSteps,
  usePreviewClean,
  usePreviewFeatures,
} from "../hooks/useDatasets";
import { useRecipeVersions, useSaveRecipe } from "../hooks/useRecipes";
import { useStoredRecipeRef } from "../hooks/useStoredRecipeRef";
import type { PipelineStepSpec } from "../types";

/** Mirrors GraFlex's rule: 1–64 chars, starts with a letter/digit (`__` is reserved). */
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}$/;
const nameError = (name: string): string | null =>
  NAME_PATTERN.test(name) && name === name.trim()
    ? null
    : "1–64 letters, digits, spaces, “_”, “.” or “-”, starting with a letter or digit.";

/** Remembers the last reference dataset across recipes and stages. */
const REFERENCE_DATASET_KEY = "recipes.referenceDatasetId";

type Notice = { severity: "success" | "info" | "warning" | "error"; message: string };

/** Route entry: remount per recipe so switching recipes (e.g. after “Save as…”) starts clean. */
export default function RecipeEditorPage({ definition }: { definition: StageDefinition }) {
  const { name } = useParams();
  return <RecipeEditor key={`${definition.stage}:${name ?? "__new"}`} definition={definition} routeName={name} />;
}

/**
 * Edit one reusable recipe (`<basePath>/:name`) or build a new one (`<basePath>/new`), for
 * either stage.
 *
 * A recipe belongs to no dataset. The **reference dataset** is only what Preview runs the
 * recipe against (nothing is written), so the same recipe can be tried on several datasets.
 * A features recipe is previewed **after a cleaning recipe** of the user's choice: GraFlex
 * cleans the raw data with it in memory, then applies the feature steps. **Save** writes a new
 * version (none if nothing changed); **Save as…** creates a new recipe under another name; older
 * versions load from the version picker.
 */
function RecipeEditor({ definition, routeName }: { definition: StageDefinition; routeName: string | undefined }) {
  const { stage, title, basePath, outputNoun } = definition;
  const isFeatures = stage === "features";
  const isNew = routeName === undefined;
  const recipeName = routeName ?? "";
  const navigate = useNavigate();
  const location = useLocation();

  const cleaningSteps = useCleaningSteps();
  const featureSteps = useFeatureSteps();
  const stepsAvailable = isFeatures ? featureSteps : cleaningSteps;
  const datasets = useDatasets();
  const versionsQuery = useRecipeVersions(stage, routeName ?? null);
  const save = useSaveRecipe(stage);
  const previewClean = usePreviewClean();
  const analyzeClean = useAnalyzeClean();
  const previewFeatures = usePreviewFeatures();
  const preview = isFeatures ? previewFeatures : previewClean;

  // --- The recipe version being edited -------------------------------------------------
  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data]);
  const latest = versions.at(-1) ?? null;
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null); // null = latest
  const loaded =
    selectedVersion === null ? latest : (versions.find((v) => v.version === selectedVersion) ?? latest);
  const loadedSteps = useMemo(() => loaded?.config.steps ?? [], [loaded]);

  const [steps, setSteps] = useState<PipelineStepSpec[]>([]);
  useEffect(() => setSteps(loadedSteps), [loadedSteps]);
  const dirty = JSON.stringify(steps) !== JSON.stringify(loadedSteps);

  const [newName, setNewName] = useState("");
  const [notice, setNotice] = useState<Notice | null>(
    (location.state as { notice?: Notice } | null)?.notice ?? null,
  );
  const [pendingVersion, setPendingVersion] = useState<number | null>(null);
  const [saveAsOpen, setSaveAsOpen] = useState(false);

  // --- Preview target: reference dataset (+ the cleaning recipe a features recipe follows)
  const [datasetId, setDatasetId] = useState<string>(() => localStorage.getItem(REFERENCE_DATASET_KEY) ?? "");
  useEffect(() => {
    const list = datasets.data;
    if (!list || list.length === 0) return;
    if (!list.some((d) => d.id === datasetId)) setDatasetId(list[0].id);
  }, [datasets.data, datasetId]);
  useEffect(() => {
    if (datasetId) localStorage.setItem(REFERENCE_DATASET_KEY, datasetId);
  }, [datasetId]);
  const [cleaningRef, setCleaningRef] = useStoredRecipeRef("features.previewCleaningRecipe");

  // --- Step editing --------------------------------------------------------------------
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upsertStep = (spec: PipelineStepSpec) => {
    setSteps((prev) => (editIndex !== null ? prev.map((s, i) => (i === editIndex ? spec : s)) : [...prev, spec]));
    setDialogOpen(false);
    setEditIndex(null);
  };
  const moveStep = (index: number, delta: number) =>
    setSteps((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const removeStep = (index: number) => setSteps((prev) => prev.filter((_, i) => i !== index));

  const importFile = async (file: File) => {
    const result = await parseRecipeFile(file, stepsAvailable.data ?? []);
    if (!result.ok) {
      setNotice({ severity: "error", message: result.message });
      return;
    }
    setSteps(result.steps);
    setNotice(
      result.dropped.length > 0
        ? {
            severity: "warning",
            message: `Imported ${result.steps.length} step(s); skipped unknown: ${result.dropped.join(", ")}.`,
          }
        : { severity: "success", message: `Imported ${result.steps.length} step(s) — save to keep them.` },
    );
  };

  // --- Preview (writes nothing) ---------------------------------------------------------
  const liveKey = JSON.stringify({ datasetId, steps, cleaningRef: isFeatures ? cleaningRef : null });
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const analyze = isFeatures ? null : analyzeClean;
  const hasPreview = preview.data != null || analyze?.data != null;
  const previewStale = hasPreview && previewKey !== liveKey;
  const previewPending = preview.isPending || !!analyze?.isPending;
  const previewError = preview.isError || !!analyze?.isError;
  const runPreview = () => {
    if (!datasetId) return;
    setPreviewKey(liveKey);
    if (isFeatures) {
      previewFeatures.mutate({ datasetId, steps, cleaningRecipe: cleaningRef });
    } else {
      previewClean.mutate({ datasetId, steps });
      analyzeClean.mutate({ datasetId, steps });
    }
  };
  const warnings = useMemo(
    () => preview.data?.warnings ?? analyze?.data?.warnings ?? [],
    [preview.data, analyze?.data],
  );
  const flagged = useMemo(
    () => (previewStale ? new Set<number>() : new Set(warnings.map((w) => w.position))),
    [warnings, previewStale],
  );

  // --- Save ----------------------------------------------------------------------------
  const goTo = (name: string, message: string) =>
    navigate(`${basePath}/${encodeURIComponent(name)}`, {
      replace: true,
      state: { notice: { severity: "success", message } satisfies Notice },
    });

  const saveCurrent = () => {
    setNotice(null);
    if (isNew) {
      save.mutate(
        { name: newName, steps, createOnly: true },
        { onSuccess: (r) => goTo(r.name, `Created “${r.name}” (version ${r.version}).`) },
      );
      return;
    }
    save.mutate(
      { name: recipeName, steps, createOnly: false },
      {
        onSuccess: (r) => {
          setSelectedVersion(null);
          setNotice(
            r.created
              ? { severity: "success", message: `Saved version ${r.version}.` }
              : { severity: "info", message: `No changes to save — still version ${r.version}.` },
          );
        },
      },
    );
  };

  const saveAs = (name: string) => {
    setNotice(null);
    save.mutate(
      { name, steps, createOnly: true },
      {
        onSuccess: (r) => {
          setSaveAsOpen(false);
          goTo(r.name, `Saved as new recipe “${r.name}” (version ${r.version}).`);
        },
      },
    );
  };

  const chooseVersion = (version: number) => {
    if (dirty) setPendingVersion(version);
    else setSelectedVersion(version === latest?.version ? null : version);
  };

  // --- Render --------------------------------------------------------------------------
  const notFound = !isNew && versionsQuery.isError;
  const newNameError = isNew && newName ? nameError(newName) : null;
  const canSave = steps.length > 0 && !save.isPending && (isNew ? newName !== "" && !newNameError : true);
  const viewingOld = loaded !== null && latest !== null && loaded.version !== latest.version;
  const lowerTitle = title.toLowerCase();

  return (
    <>
      <PageHeader title={isNew ? `New ${lowerTitle} recipe` : `${title} recipe — ${routeName}`} />
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(basePath)}>
          Back to recipes
        </Button>
      </Stack>

      {(stepsAvailable.isLoading || versionsQuery.isLoading) && <CircularProgress />}
      {stepsAvailable.isError && <Alert severity="error">Failed to load {lowerTitle} steps.</Alert>}
      {notFound && (
        <Alert severity="error">
          No {lowerTitle} recipe named “{routeName}”.
        </Alert>
      )}

      {stepsAvailable.data && !notFound && !versionsQuery.isLoading && (
        <Card>
          <CardContent>
            {/* Identity: name (new) or version picker (existing) */}
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ mb: 3, alignItems: { sm: "center" } }}
            >
              {isNew ? (
                <TextField
                  size="small"
                  label="Recipe name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  error={!!newNameError}
                  helperText={newNameError ?? "Recipes are shared — any dataset or pipeline can use them."}
                  sx={{ minWidth: 320 }}
                />
              ) : (
                <TextField
                  select
                  size="small"
                  label="Version"
                  value={loaded?.version ?? ""}
                  onChange={(e) => chooseVersion(Number(e.target.value))}
                  sx={{ minWidth: 220 }}
                >
                  {[...versions].reverse().map((v) => (
                    <MenuItem key={v.version} value={v.version}>
                      v{v.version}
                      {v.version === latest?.version ? " (latest)" : ""}
                      {v.created_at ? ` — ${new Date(v.created_at).toLocaleString()}` : ""}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {dirty && <Chip size="small" color="warning" variant="outlined" label="Unsaved changes" />}
              {viewingOld && !dirty && (
                <Chip size="small" variant="outlined" label="Older version — saving makes it the latest" />
              )}
            </Stack>

            {notice && (
              <Alert severity={notice.severity} sx={{ mb: 2 }} onClose={() => setNotice(null)}>
                {notice.message}
              </Alert>
            )}
            {save.isError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {errorMessage(save.error, "Save failed — check the step settings.")}
              </Alert>
            )}

            {/* Steps */}
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Steps{" "}
              <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>
                (run top to bottom)
              </Typography>
            </Typography>
            <Box sx={{ mb: 2 }}>
              <StepList
                steps={steps}
                flagged={flagged}
                onMove={moveStep}
                onEdit={(i) => {
                  setEditIndex(i);
                  setDialogOpen(true);
                }}
                onRemove={removeStep}
              />
            </Box>
            <Stack direction="row" spacing={1} sx={{ mb: 3, flexWrap: "wrap", gap: 1 }}>
              <Button
                startIcon={<AddIcon />}
                onClick={() => {
                  setEditIndex(null);
                  setDialogOpen(true);
                }}
              >
                Add step
              </Button>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                disabled={steps.length === 0}
                onClick={() => downloadRecipeJson(isNew ? newName : recipeName, stage, steps)}
              >
                Export
              </Button>
              <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => fileInputRef.current?.click()}>
                Import
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importFile(file);
                  e.target.value = ""; // allow re-importing the same file
                }}
              />
            </Stack>

            <Divider sx={{ mb: 3 }} />

            {/* Preview against a reference dataset */}
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              Try it on a dataset
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
              {isFeatures
                ? "Preview cleans the chosen dataset's raw data with the chosen cleaning recipe, then applies these feature steps — all in memory. Nothing is written, and the recipe stays independent of both."
                : "Preview runs the recipe against the chosen dataset in memory — nothing is written and the recipe stays independent of the dataset."}
            </Typography>
            {datasets.data && datasets.data.length === 0 ? (
              <Alert severity="info" sx={{ mb: 2 }}>
                Upload a dataset on the Datasets page to preview recipes against it.
              </Alert>
            ) : (
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={2}
                sx={{ mb: 2, alignItems: { md: "center" }, flexWrap: "wrap" }}
              >
                <TextField
                  select
                  size="small"
                  label="Reference dataset"
                  value={datasets.data?.some((d) => d.id === datasetId) ? datasetId : ""}
                  onChange={(e) => setDatasetId(e.target.value)}
                  sx={{ minWidth: 280 }}
                >
                  {(datasets.data ?? []).map((d) => (
                    <MenuItem key={d.id} value={d.id}>
                      {d.name}
                    </MenuItem>
                  ))}
                </TextField>
                {isFeatures && (
                  <RecipeRefPicker
                    stage="cleaning"
                    label="After cleaning recipe"
                    value={cleaningRef}
                    onChange={setCleaningRef}
                  />
                )}
                <Button
                  variant="outlined"
                  onClick={runPreview}
                  disabled={!datasetId || previewPending || (isFeatures && !cleaningRef)}
                >
                  {previewPending ? "Previewing…" : "Preview"}
                </Button>
              </Stack>
            )}

            {(previewError || hasPreview) && (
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
                {previewError && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {errorMessage(preview.error ?? analyze?.error, "Preview failed — check the step settings.")}
                  </Alert>
                )}
                {previewStale && (
                  <Alert severity="warning" sx={{ mb: 2 }}>
                    The recipe or preview target changed since this preview ran — re-run Preview to see the current
                    result.
                  </Alert>
                )}
                {!previewStale && <ColumnWarnings warnings={warnings} />}
                {preview.data?.cleaning && (
                  <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                    Cleaned with “{preview.data.cleaning.name}” v{preview.data.cleaning.version}:{" "}
                    {preview.data.cleaning.rows_in} → {preview.data.cleaning.rows_out} rows.
                  </Typography>
                )}
                {analyze?.data && (
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle1" sx={{ color: "secondary.main", fontWeight: 600, mb: 1 }}>
                      Data quality
                    </Typography>
                    <AnalyzeResult report={analyze.data} />
                  </Box>
                )}
                {preview.data && (
                  <Box>
                    {isFeatures && (
                      <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                        {preview.data.columns_out.length} columns out
                        {preview.data.columns_out.length > preview.data.columns_in.length
                          ? ` (${preview.data.columns_out.length - preview.data.columns_in.length} added)`
                          : ""}
                        .
                      </Typography>
                    )}
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                      First rows of the {outputNoun} result
                    </Typography>
                    <PreviewSample data={preview.data} />
                  </Box>
                )}
              </Box>
            )}

            <Divider sx={{ my: 2 }} />
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", flexWrap: "wrap", gap: 1 }}>
              {!isNew && (
                <Button
                  variant="outlined"
                  onClick={() => {
                    save.reset();
                    setSaveAsOpen(true);
                  }}
                  disabled={steps.length === 0 || save.isPending}
                >
                  Save as…
                </Button>
              )}
              <Button variant="contained" onClick={saveCurrent} disabled={!canSave}>
                {save.isPending ? "Saving…" : isNew ? "Create recipe" : "Save"}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      <StepDialog
        open={dialogOpen}
        steps={stepsAvailable.data ?? []}
        initial={editIndex !== null ? steps[editIndex] : null}
        onClose={() => {
          setDialogOpen(false);
          setEditIndex(null);
        }}
        onAdd={upsertStep}
      />

      <SaveAsDialog
        open={saveAsOpen}
        pending={save.isPending}
        error={save.isError ? errorMessage(save.error, "Save failed.") : null}
        onClose={() => setSaveAsOpen(false)}
        onSave={saveAs}
      />

      <ConfirmDialog
        open={pendingVersion !== null}
        title="Discard unsaved changes?"
        message="Loading another version replaces the steps you're editing."
        confirmLabel="Discard"
        onClose={() => setPendingVersion(null)}
        onConfirm={() => {
          if (pendingVersion !== null) {
            setSelectedVersion(pendingVersion === latest?.version ? null : pendingVersion);
            // Same version re-selected: the effect won't re-fire, so reset the steps directly.
            if (pendingVersion === loaded?.version) setSteps(loadedSteps);
          }
          setPendingVersion(null);
        }}
      />
    </>
  );
}

/** Asks for a new recipe name; the save fails with 409 (shown here) if it is taken. */
function SaveAsDialog({
  open,
  pending,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (open) setName("");
  }, [open]);
  const invalid = name ? nameError(name) : null;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Save as a new recipe</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="New recipe name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={!!invalid}
          helperText={invalid ?? " "}
          sx={{ mt: 1 }}
        />
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => onSave(name)} disabled={!name || !!invalid || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
