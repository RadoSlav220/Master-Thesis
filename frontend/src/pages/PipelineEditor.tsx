import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Background,
  BackgroundVariant,
  Controls,
  type Connection,
  type Edge,
  type Node,
  type NodeChangeset,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SaveIcon from "@mui/icons-material/Save";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { errorMessage } from "../components/recipe/format";
import BlockInspector from "../components/training/BlockInspector";
import BlockNode, { type BlockNodeData } from "../components/training/BlockNode";
import InputsPanel from "../components/training/InputsPanel";
import SettingsPanel from "../components/training/SettingsPanel";
import {
  blockName,
  connectBlocks,
  deriveEdges,
  describeLoc,
  INPUT_KINDS,
  newId,
  parseSpec,
  removeBlock,
  renameBlock,
  resolveForValidation,
  uniqueName,
} from "../components/training/spec";
import { useDatasets } from "../hooks/useDatasets";
import { useDeletePipeline, usePipeline, useUpdatePipeline } from "../hooks/usePipelines";
import { useTrainingSchema, useValidateTraining } from "../hooks/useTraining";
import type { PipelineSpec, TrainingBlock, TrainingValidation } from "../types";

const nodeTypes = { block: BlockNode };

const EDGE_COLOR = "#1976d2";
const edgeStyle = (kind: "ref" | "chain" | "source") => ({
  type: "default" as const,
  animated: kind !== "source",
  markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: kind === "source" ? "#90a4ae" : EDGE_COLOR },
  style: {
    strokeWidth: kind === "source" ? 1.5 : 2.5,
    stroke: kind === "source" ? "#90a4ae" : EDGE_COLOR,
    strokeDasharray: kind === "chain" ? "6 4" : kind === "source" ? "2 4" : undefined,
  },
});

/** Block settings worth showing on the node face (beyond its name and references). */
const SUMMARY_SKIP = new Set(["name", "spec_version", "inputs", "input", "prediction", "target"]);

type TabKey = "inputs" | "network" | "settings";

export default function PipelineEditor() {
  return (
    <ReactFlowProvider>
      <PipelineEditorInner />
    </ReactFlowProvider>
  );
}

/**
 * A pipeline: its **inputs** (each a dataset with a cleaning and a feature recipe, by
 * `name@version`) and the **training stage** modelled over them — GraFlex's block network,
 * the model/optimisation settings, and the split. Every block kind, field and component comes
 * from GraFlex's `/training/schema`; **Validate** loads the config in GraFlex exactly as a run
 * would (no data is read, nothing trains). **Run** is not available yet.
 */
function PipelineEditorInner() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const pipelineQuery = usePipeline(id ?? null);
  const datasetsQuery = useDatasets();
  const schemaQuery = useTrainingSchema();
  const update = useUpdatePipeline();
  const del = useDeletePipeline();
  const validate = useValidateTraining();

  const [name, setName] = useState("");
  const [spec, setSpec] = useState<PipelineSpec | null>(null);
  const [legacy, setLegacy] = useState(false);
  const [tab, setTab] = useState<TabKey>("inputs");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addAnchor, setAddAnchor] = useState<HTMLElement | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validation, setValidation] = useState<{ result: TrainingValidation | null; problems: string[] } | null>(null);
  const [connectNote, setConnectNote] = useState<string | null>(null);
  const seeded = useRef(false);

  // Seed from the loaded pipeline exactly once.
  useEffect(() => {
    if (seeded.current || !pipelineQuery.data) return;
    const parsed = parseSpec(pipelineQuery.data.graph);
    setName(pipelineQuery.data.name);
    setSpec(parsed.spec);
    setLegacy(parsed.legacy);
    seeded.current = true;
  }, [pipelineQuery.data]);

  const schema = schemaQuery.data;
  const blocks = useMemo(() => spec?.network.blocks ?? [], [spec]);
  const references = useMemo(() => schema?.block_references ?? [], [schema]);

  // Any edit makes an earlier validation result stale.
  const edit = useCallback((change: (s: PipelineSpec) => PipelineSpec) => {
    setSpec((s) => (s ? change(s) : s));
    setValidation(null);
  }, []);
  const setBlocks = useCallback(
    (change: (b: TrainingBlock[]) => TrainingBlock[]) =>
      edit((s) => ({ ...s, network: { ...s.network, blocks: change(s.network.blocks) } })),
    [edit],
  );

  // --- Canvas ---------------------------------------------------------------------------
  const flaggedNames = useMemo(() => {
    const names = new Set<string>();
    for (const error of validation?.result?.errors ?? []) {
      const parts = error.loc.split(".");
      if (parts[0] === "network" && parts[1] === "blocks" && /^\d+$/.test(parts[2] ?? "")) {
        const b = blocks[Number(parts[2])];
        if (b) names.add(b.id);
      }
    }
    return names;
  }, [validation, blocks]);

  const nodes: Node[] = useMemo(
    () =>
      blocks.map((block, index) => {
        const input = INPUT_KINDS.has(block.kind) ? spec?.inputs.find((i) => i.id === block.input) : undefined;
        const data: BlockNodeData = {
          kind: block.kind,
          name: blockName(block),
          order: index + 1,
          inputLabel: INPUT_KINDS.has(block.kind) ? (input?.name ?? null) : undefined,
          summary: Object.entries(block.config).filter(
            ([k, v]) => !SUMMARY_SKIP.has(k) && v !== undefined && v !== "" && !(typeof v === "object" && v !== null && !Array.isArray(v)),
          ),
          flagged: flaggedNames.has(block.id),
        };
        return {
          id: block.id,
          type: "block",
          position: spec?.layout[block.id] ?? { x: 60 + index * 250, y: 140 },
          data,
          selected: block.id === selectedId,
        };
      }),
    [blocks, spec, selectedId, flaggedNames],
  );

  const edges: Edge[] = useMemo(
    () =>
      deriveEdges(blocks, references).map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        deletable: false,
        ...edgeStyle(e.kind),
      })),
    [blocks, references],
  );

  // Only positions are taken from the canvas (selection is our own state); they go to the layout.
  const onNodesChange = useCallback((changes: NodeChangeset<Node>) => {
    const moves = changes.getByType("position").filter((c) => c.position);
    if (moves.length === 0) return;
    setSpec((s) =>
      s ? { ...s, layout: { ...s.layout, ...Object.fromEntries(moves.map((c) => [c.id, c.position!])) } } : s,
    );
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!schema || !connection.source || !connection.target) return;
      const next = connectBlocks(blocks, connection.source, connection.target, schema);
      if (next) {
        setBlocks(() => next);
        setConnectNote(null);
      } else {
        setConnectNote("That block has no field that can read another block — it reads the block before it.");
      }
    },
    [blocks, schema, setBlocks],
  );

  const addBlock = (kind: string) => {
    if (!spec) return;
    const block: TrainingBlock = {
      id: newId("blk"),
      kind,
      input: INPUT_KINDS.has(kind) ? (spec.inputs[0]?.id ?? null) : undefined,
      config: { name: uniqueName(kind, blocks) },
    };
    const last = blocks.at(-1);
    const lastPos = last ? spec.layout[last.id] : undefined;
    const position = lastPos ? { x: lastPos.x + 250, y: lastPos.y } : { x: 60 + blocks.length * 250, y: 140 };
    edit((s) => ({
      ...s,
      network: { ...s.network, blocks: [...s.network.blocks, block] },
      layout: { ...s.layout, [block.id]: position },
    }));
    setSelectedId(block.id);
    setAddAnchor(null);
  };

  const moveBlock = (blockId: string, delta: number) =>
    setBlocks((list) => {
      const i = list.findIndex((b) => b.id === blockId);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  // --- Validate / save -------------------------------------------------------------------
  const runValidation = () => {
    if (!spec) return;
    const { body, problems } = resolveForValidation(spec, datasetsQuery.data ?? []);
    for (const input of spec.inputs) {
      if (!input.cleaning) problems.push(`Input “${input.name}” has no cleaning recipe.`);
    }
    setValidation({ result: null, problems });
    validate.mutate(body, { onSuccess: (result) => setValidation({ result, problems }) });
  };

  const save = () => {
    if (!id || !spec) return;
    update.mutate(
      { id, payload: { name: name.trim() || "Untitled pipeline", graph: spec } },
      {
        onSuccess: () => {
          setSaved(true);
          setLegacy(false);
        },
      },
    );
  };

  if (pipelineQuery.isLoading || (pipelineQuery.data && !spec)) return <CircularProgress />;
  if (pipelineQuery.isError || !pipelineQuery.data || !spec)
    return <Alert severity="error">Failed to load pipeline.</Alert>;

  const selectedIndex = blocks.findIndex((b) => b.id === selectedId);
  const selected = selectedIndex >= 0 ? blocks[selectedIndex] : null;
  const result = validation?.result;

  return (
    <Box
      sx={{
        mt: -3,
        mr: -3,
        mb: -3,
        height: "calc(100vh - 64px)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Toolbar */}
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", px: 2, py: 1, borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}
      >
        <Tooltip title="Back to pipelines">
          <IconButton size="small" onClick={() => navigate("/pipelines")}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <TextField
          variant="standard"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Pipeline name"
          sx={{ minWidth: 220 }}
          slotProps={{ input: { style: { fontSize: 18, fontWeight: 600 } } }}
        />
        <Box sx={{ flexGrow: 1 }} />
        <Button
          size="small"
          variant="outlined"
          startIcon={<FactCheckIcon />}
          onClick={runValidation}
          disabled={validate.isPending || !schema}
        >
          {validate.isPending ? "Validating…" : "Validate"}
        </Button>
        <Tooltip title="Execution isn't available yet — the training stage is modelled and validated only.">
          <span>
            <Button size="small" variant="outlined" startIcon={<PlayArrowIcon />} disabled>
              Run
            </Button>
          </span>
        </Tooltip>
        <Button variant="contained" size="small" startIcon={<SaveIcon />} onClick={save} disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save"}
        </Button>
        <Tooltip title="Delete pipeline">
          <IconButton size="small" color="error" onClick={() => setDeleteOpen(true)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v as TabKey)} sx={{ px: 2, borderBottom: "1px solid", borderColor: "divider" }}>
        <Tab value="inputs" label={`Inputs (${spec.inputs.length})`} />
        <Tab value="network" label={`Training network (${blocks.length})`} />
        <Tab value="settings" label="Training settings" />
      </Tabs>

      {legacy && (
        <Alert severity="info" onClose={() => setLegacy(false)} sx={{ borderRadius: 0 }}>
          This pipeline was saved in the old feature-graph format; it starts empty here. Saving replaces it.
        </Alert>
      )}
      {update.isError && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {errorMessage(update.error, "Saving the pipeline failed.")}
        </Alert>
      )}
      {schemaQuery.isError && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          Couldn't load the training schema from GraFlex — is it running?
        </Alert>
      )}
      {validate.isError && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {errorMessage(validate.error, "Validation failed to run.")}
        </Alert>
      )}
      {validation && (result || validation.problems.length > 0) && (
        <Alert
          severity={
            !result ? "warning" : result.errors.length + validation.problems.length > 0 ? "error" : result.warnings.length ? "warning" : "success"
          }
          onClose={() => setValidation(null)}
          sx={{ borderRadius: 0, maxHeight: 220, overflowY: "auto" }}
        >
          <AlertTitle>
            {!result
              ? "Checking…"
              : result.valid && validation.problems.length === 0
                ? "GraFlex accepts this training config"
                : "This training config has problems"}
          </AlertTitle>
          {validation.problems.map((p) => (
            <Typography key={p} variant="body2">
              • {p}
            </Typography>
          ))}
          {result?.errors.map((e, i) => (
            <Typography key={i} variant="body2">
              • {describeLoc(e.loc, blocks)}: {e.message}
            </Typography>
          ))}
          {result?.warnings.map((w) => (
            <Typography key={w} variant="body2" sx={{ color: "warning.dark" }}>
              • {w}
            </Typography>
          ))}
          {result?.valid && validation.problems.length === 0 && (
            <Typography variant="body2">Nothing was run — execution isn't available yet.</Typography>
          )}
        </Alert>
      )}

      <Box sx={{ flexGrow: 1, minHeight: 0, position: "relative" }}>
        {tab === "inputs" && (
          <InputsPanel
            inputs={spec.inputs}
            blocks={blocks}
            datasets={datasetsQuery.data ?? []}
            onChange={(inputs) =>
              edit((s) => ({
                ...s,
                inputs,
                // A block whose input was removed reads none.
                network: {
                  ...s.network,
                  blocks: s.network.blocks.map((b) =>
                    b.input && !inputs.some((i) => i.id === b.input) ? { ...b, input: null } : b,
                  ),
                },
              }))
            }
          />
        )}

        {tab === "settings" &&
          (schema ? (
            <SettingsPanel
              schema={schema}
              model={spec.network.model}
              optimisation={spec.optimisation}
              split={spec.split}
              onModel={(model) => edit((s) => ({ ...s, network: { ...s.network, model } }))}
              onOptimisation={(optimisation) => edit((s) => ({ ...s, optimisation }))}
              onSplit={(split) => edit((s) => ({ ...s, split }))}
            />
          ) : (
            <Box sx={{ p: 3 }}>
              <CircularProgress />
            </Box>
          ))}

        {tab === "network" && (
          <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", px: 2, py: 0.75, borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}
            >
              <Button size="small" startIcon={<AddIcon />} disabled={!schema} onClick={(e) => setAddAnchor(e.currentTarget)}>
                Add block
              </Button>
              <Divider orientation="vertical" flexItem />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Solid arrows: a block reads the block it names · dashed: reads the block before it · dotted: a view's
                data source. Drag from a block's right handle to another block to wire it.
              </Typography>
            </Stack>
            <Menu anchorEl={addAnchor} open={!!addAnchor} onClose={() => setAddAnchor(null)}>
              {Object.entries(schema?.block_models ?? {}).map(([kind, model]) => {
                const description = schema?.training_schema.$defs?.[model]?.description;
                return (
                  <MenuItem key={kind} onClick={() => addBlock(kind)} sx={{ display: "block", maxWidth: 420, whiteSpace: "normal" }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {kind}
                    </Typography>
                    {typeof description === "string" && (
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {description.split("\n")[0]}
                      </Typography>
                    )}
                  </MenuItem>
                );
              })}
            </Menu>

            <Box sx={{ flexGrow: 1, position: "relative", minHeight: 0, bgcolor: "#f5f7fa" }}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onConnect={onConnect}
                onNodeClick={(_, node) => setSelectedId(node.id)}
                onPaneClick={() => setSelectedId(null)}
                fitView
                deleteKeyCode={null}
                proOptions={{ hideAttribution: true }}
                style={{ background: "#f5f7fa" }}
              >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.5} color="#b4c0cc" />
                <Controls />
                <MiniMap pannable zoomable nodeStrokeWidth={2} />
              </ReactFlow>

              {blocks.length === 0 && (
                <Box
                  sx={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    pointerEvents: "none",
                    gap: 1,
                  }}
                >
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    Model the training stage
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 520, textAlign: "center" }}>
                    Add a <code>data</code> block per input, then process and read out the nodes — e.g. project → graph →
                    time → view → loss. Validate checks it in GraFlex without running anything.
                  </Typography>
                </Box>
              )}

              {selected && schema && (
                <BlockInspector
                  key={selected.id}
                  block={selected}
                  index={selectedIndex}
                  blocks={blocks}
                  schema={schema}
                  inputs={spec.inputs}
                  onChange={(next) => setBlocks((list) => list.map((b) => (b.id === next.id ? next : b)))}
                  onRename={(next) => setBlocks((list) => renameBlock(list, selected.id, next, references))}
                  onMove={(delta) => moveBlock(selected.id, delta)}
                  onDelete={() => {
                    setBlocks((list) => removeBlock(list, selected.id, references));
                    setSelectedId(null);
                  }}
                  onClose={() => setSelectedId(null)}
                />
              )}
            </Box>
          </Box>
        )}
      </Box>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete pipeline"
        message={`Delete "${name}"? This removes its inputs and training model.`}
        pending={del.isPending}
        onConfirm={() => id && del.mutate(id, { onSuccess: () => navigate("/pipelines") })}
        onClose={() => setDeleteOpen(false)}
      />
      <Snackbar
        open={saved}
        autoHideDuration={2500}
        onClose={() => setSaved(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setSaved(false)}>
          Pipeline saved.
        </Alert>
      </Snackbar>
      <Snackbar
        open={!!connectNote}
        autoHideDuration={3500}
        onClose={() => setConnectNote(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="info" variant="filled" onClose={() => setConnectNote(null)}>
          {connectNote}
        </Alert>
      </Snackbar>
    </Box>
  );
}
