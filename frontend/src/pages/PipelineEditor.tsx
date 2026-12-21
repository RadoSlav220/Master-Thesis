import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  type Node,
  type NodeChangeset,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  GlobalStyles,
  IconButton,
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
import StorageIcon from "@mui/icons-material/Storage";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SaveIcon from "@mui/icons-material/Save";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { errorMessage } from "../components/recipe/format";
import BlockInspector from "../components/training/BlockInspector";
import BlockPickerDialog from "../components/training/BlockPickerDialog";
import CanvasLegend from "../components/training/CanvasLegend";
import BlockNode, { type BlockNodeData } from "../components/training/BlockNode";
import InputInspector from "../components/training/InputInspector";
import AddInputDialog from "../components/training/AddInputDialog";
import InputNode, { type InputNodeData } from "../components/training/InputNode";
import SettingsPanel from "../components/training/SettingsPanel";
import {
  blockName,
  deriveEdges,
  freeSpot,
  describeLoc,
  INPUT_COLORS,
  INPUT_KINDS,
  inputLabel,
  slugName,
  inputVersion,
  missingRequired,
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
import type { PipelineInput, PipelineSpec, TrainingBlock, TrainingValidation } from "../types";

// Not "input": React Flow styles its built-in "input" node type (a black-bordered box).
const nodeTypes = { block: BlockNode, pipelineInput: InputNode };

const EDGE_COLOR = "#1976d2";
const edgeStyle = (kind: "ref" | "chain" | "source" | "input", inputColor = "#00695c") => {
  const color = kind === "source" ? "#90a4ae" : kind === "input" ? inputColor : EDGE_COLOR;
  return {
    type: "default" as const,
    animated: kind !== "source",
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color },
    style: {
      strokeWidth: kind === "source" ? 1.5 : 2.5,
      stroke: color,
      strokeDasharray: kind === "chain" ? "6 4" : kind === "source" ? "2 4" : undefined,
    },
  };
};

/** Block settings worth showing on the node face (beyond its name and references). */
const SUMMARY_SKIP = new Set(["name", "spec_version", "inputs", "input", "prediction", "target"]);

type TabKey = "pipeline" | "settings";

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
  const [tab, setTab] = useState<TabKey>("pipeline");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The add-block dialog, and the node whose "+" opened it (null = the toolbar button).
  const [addMenu, setAddMenu] = useState<{ fromId: string | null } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addInputOpen, setAddInputOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validation, setValidation] = useState<{ result: TrainingValidation | null; problems: string[] } | null>(null);
  const seeded = useRef(false);
  const reactFlow = useReactFlow();
  // A node just added, to bring into view once React Flow has measured it.
  const [focusId, setFocusId] = useState<string | null>(null);

  // Seed from the loaded pipeline exactly once.
  useEffect(() => {
    if (seeded.current || !pipelineQuery.data) return;
    setName(pipelineQuery.data.name);
    setSpec(parseSpec(pipelineQuery.data.graph));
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

  /**
   * Create a `data` block reading `inputId`, just before `beforeId` in the order (it has to
   * exist before the block that names it), and return its name — for a union picking a dataset.
   */
  const addDataBlockFor = (inputId: string, beforeId: string): string => {
    if (!spec) return "";
    const input = spec.inputs.find((i) => i.id === inputId);
    const name = uniqueName(slugName(input ? inputLabel(input, spec.inputs, datasetsQuery.data ?? []) : "data"), blocks);
    const block: TrainingBlock = { id: newId("blk"), kind: "data", input: inputId, config: { name } };
    const anchor = spec.layout[beforeId] ?? { x: 300, y: 140 };
    const position = freeSpot(spec.layout, { x: anchor.x - 260, y: anchor.y });
    edit((s) => {
      const list = [...s.network.blocks];
      const at = Math.max(0, list.findIndex((b) => b.id === beforeId));
      list.splice(at, 0, block);
      return { ...s, network: { ...s.network, blocks: list }, layout: { ...s.layout, [block.id]: position } };
    });
    return name;
  };

  // Node "+" and trash. Stable, so the node data they ride in only changes with the spec.
  const openAddMenu = useCallback(
    (fromId: string) => setAddMenu({ fromId }),
    [],
  );
  const deleteNodeById = useCallback(
    (nodeId: string) => {
      edit((s) => {
        if (s.inputs.some((i) => i.id === nodeId)) {
          return {
            ...s,
            inputs: s.inputs.filter((i) => i.id !== nodeId),
            // A block whose input was removed reads none.
            network: {
              ...s.network,
              blocks: s.network.blocks.map((b) => (b.input === nodeId ? { ...b, input: null } : b)),
            },
          };
        }
        return { ...s, network: { ...s.network, blocks: removeBlock(s.network.blocks, nodeId, references) } };
      });
      setSelectedId((current) => (current === nodeId ? null : current));
    },
    [edit, references],
  );

  // --- Canvas ---------------------------------------------------------------------------
  const flaggedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const error of validation?.result?.errors ?? []) {
      const parts = error.loc.split(".");
      if (parts[0] === "network" && parts[1] === "blocks" && /^\d+$/.test(parts[2] ?? "")) {
        const b = blocks[Number(parts[2])];
        if (b) ids.add(b.id);
      }
    }
    return ids;
  }, [validation, blocks]);

  const inputs = useMemo(() => spec?.inputs ?? [], [spec]);
  // Each input's accent colour, by its position in the list; its edges share it.
  const inputColor = useCallback(
    (inputId: string) => INPUT_COLORS[Math.max(0, inputs.findIndex((i) => i.id === inputId)) % INPUT_COLORS.length],
    [inputs],
  );
  // The nodes as the spec describes them. React Flow keeps its own copy (`rfNodes`, below)
  // because it stores each node's measured size and drag state on it; rebuilding the list
  // from the spec on every render would drop those and make nodes flicker while dragged.
  const derivedNodes: Node[] = useMemo(
    () => [
      ...inputs.map((input, index) => {
        const data: InputNodeData = {
          onAdd: openAddMenu,
          onDelete: deleteNodeById,
          datasetName: datasetsQuery.data?.some((d) => d.id === input.datasetId)
            ? inputLabel(input, inputs, datasetsQuery.data ?? [])
            : null,
          cleaning: input.cleaning,
          features: input.features,
          color: inputColor(input.id),
        };
        return {
          id: input.id,
          type: "pipelineInput",
          position: spec?.layout[input.id] ?? { x: -300, y: 60 + index * 230 },
          data,
          selected: input.id === selectedId,
        };
      }),
      ...blocks.map((block, index) => {
        const input = INPUT_KINDS.has(block.kind) ? spec?.inputs.find((i) => i.id === block.input) : undefined;
        const data: BlockNodeData = {
          onAdd: openAddMenu,
          onDelete: deleteNodeById,
          kind: block.kind,
          name: blockName(block),
          order: index + 1,
          inputLabel: INPUT_KINDS.has(block.kind)
            ? input
              ? inputLabel(input, inputs, datasetsQuery.data ?? []) +
                (block.kind === "data" ? ` (${inputVersion(input)})` : "")
              : null
            : undefined,
          summary: Object.entries(block.config).filter(
            ([k, v]) => !SUMMARY_SKIP.has(k) && v !== undefined && v !== "" && !(typeof v === "object" && v !== null && !Array.isArray(v)),
          ),
          flagged: flaggedIds.has(block.id),
          missing: schema ? missingRequired(block, schema) : [],
        };
        return {
          id: block.id,
          type: "block",
          position: spec?.layout[block.id] ?? { x: 60 + index * 250, y: 140 },
          data,
          selected: block.id === selectedId,
        };
      }),
    ],
    [inputs, blocks, spec, selectedId, flaggedIds, datasetsQuery.data, openAddMenu, deleteNodeById, inputColor, schema],
  );

  const [rfNodes, setRfNodes] = useState<Node[]>([]);

  // Centre a newly added node in the visible canvas (left of the side panel that opens for
  // it), keeping the current zoom unless it is too far out to read the node.
  useEffect(() => {
    if (!focusId) return;
    const node = rfNodes.find((n) => n.id === focusId);
    if (!node?.measured?.width || !node.measured.height) return; // not measured yet; retry on the next change
    const zoom = Math.max(reactFlow.getZoom(), 0.8);
    const panelOffset = 190 / zoom; // half the 380px side panel, in canvas units
    void reactFlow.setCenter(
      node.position.x + node.measured.width / 2 + panelOffset,
      node.position.y + node.measured.height / 2,
      { zoom, duration: 400 },
    );
    setFocusId(null);
  }, [focusId, rfNodes, reactFlow]);
  useEffect(() => {
    setRfNodes((previous) =>
      derivedNodes.map((node) => {
        const kept = previous.find((p) => p.id === node.id);
        if (!kept) return node;
        // Keep React Flow's own fields (measured size, dragging); take data from the spec.
        return { ...kept, type: node.type, data: node.data, selected: node.selected, position: kept.dragging ? kept.position : node.position };
      }),
    );
  }, [derivedNodes]);

  const edges: Edge[] = useMemo(
    () => [
      // Which input each data/points block reads.
      ...blocks
        .filter((b) => INPUT_KINDS.has(b.kind) && b.input && inputs.some((i) => i.id === b.input))
        .map((b) => ({
          id: `input:${b.input}->${b.id}`,
          source: b.input as string,
          target: b.id,
          deletable: false,
          ...edgeStyle("input", inputColor(b.input as string)),
        })),
      ...deriveEdges(blocks, references).map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        deletable: false,
        ...edgeStyle(e.kind),
      })),
    ],
    [inputs, blocks, references, inputColor],
  );

  // React Flow applies every change to its own copy; a finished drag is saved to the layout
  // (onNodeDragStop, below).
  const onNodesChange = useCallback((changes: NodeChangeset<Node>) => {
    setRfNodes((current) => changes.applyTo(current));
  }, []);

  /**
   * Add a block of `kind`. From an input's "+", a data/points block reads that input. From a
   * block's "+", the new block goes right after it in the order (so it reads that block, or
   * for a `union`/`head` names it); from the toolbar it goes last.
   */
  const addBlock = (kind: string, fromId: string | null) => {
    if (!spec) return;
    const fromInput = fromId ? spec.inputs.find((i) => i.id === fromId) : undefined;
    const fromBlock = fromId ? blocks.find((b) => b.id === fromId) : undefined;
    // A block reading an input is named after its dataset, so lists and the canvas read well.
    const stem =
      fromInput && INPUT_KINDS.has(kind)
        ? slugName(inputLabel(fromInput, inputs, datasetsQuery.data ?? [])) + (kind === "points" ? "_points" : "")
        : kind;
    const config: Record<string, unknown> = { name: uniqueName(stem, blocks) };
    if (fromBlock && kind === "union") config.inputs = [blockName(fromBlock)];
    if (fromBlock && kind === "head") config.input = blockName(fromBlock);
    const block: TrainingBlock = {
      id: newId("blk"),
      kind,
      input: INPUT_KINDS.has(kind) ? (fromInput?.id ?? spec.inputs[0]?.id ?? null) : undefined,
      config,
    };
    const anchorId = fromId ?? blocks.at(-1)?.id;
    const anchorPos = anchorId ? spec.layout[anchorId] : undefined;
    const position = freeSpot(
      spec.layout,
      anchorPos ? { x: anchorPos.x + 260, y: anchorPos.y } : { x: 60 + blocks.length * 250, y: 140 },
    );
    edit((s) => {
      const list = [...s.network.blocks];
      const at = fromBlock ? list.findIndex((b) => b.id === fromBlock.id) + 1 : list.length;
      list.splice(at, 0, block);
      return { ...s, network: { ...s.network, blocks: list }, layout: { ...s.layout, [block.id]: position } };
    });
    setSelectedId(block.id);
    setFocusId(block.id);
    setAddMenu(null);
  };

  const createInput = (fields: Omit<PipelineInput, "id">) => {
    const input: PipelineInput = { id: newId("in"), ...fields };
    // Below the lowest input already on the canvas.
    const lowest = Math.max(-110, ...inputs.map((i) => spec?.layout[i.id]?.y ?? -110));
    edit((s) => ({
      ...s,
      inputs: [...s.inputs, input],
      layout: { ...s.layout, [input.id]: { x: -300, y: lowest + 230 } },
    }));
    setAddInputOpen(false);
    setSelectedId(input.id);
    setFocusId(input.id);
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
    setValidation({ result: null, problems });
    validate.mutate(body, { onSuccess: (result) => setValidation({ result, problems }) });
  };

  const save = () => {
    if (!id || !spec) return;
    update.mutate(
      { id, payload: { name: name.trim() || "Untitled pipeline", graph: spec } },
      { onSuccess: () => setSaved(true) },
    );
  };

  if (pipelineQuery.isLoading || (pipelineQuery.data && !spec)) return <CircularProgress />;
  if (pipelineQuery.isError || !pipelineQuery.data || !spec)
    return <Alert severity="error">Failed to load pipeline.</Alert>;

  const selectedInput = spec.inputs.find((i) => i.id === selectedId) ?? null;
  // Where a block added from the dialog goes, said in its title.
  const addFrom = addMenu?.fromId ?? null;
  const addMenuFromInput = !!addFrom && spec.inputs.some((i) => i.id === addFrom);
  const addMenuBlock = addFrom ? blocks.find((b) => b.id === addFrom) : undefined;
  const addMenuInput = addMenuFromInput ? spec.inputs.find((i) => i.id === addFrom) : undefined;
  const addMenuContext = addMenuInput
    ? `reading “${inputLabel(addMenuInput, spec.inputs, datasetsQuery.data ?? [])}”`
    : addMenuBlock
      ? `after “${blockName(addMenuBlock)}”`
      : undefined;
  const selectedIndex = blocks.findIndex((b) => b.id === selectedId);
  const selected = selectedIndex >= 0 ? blocks[selectedIndex] : null;
  const result = validation?.result;

  return (
    <Box
      sx={{
        // Cancel the page's own p:3 on every side (the nav drawer sits beside <main>, not
        // inside it), so the canvas frame's margin is the same all round.
        m: -3,
        height: "calc(100vh - 64px)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <GlobalStyles
        styles={{
          ".pipeline-node-actions": { opacity: 0, transition: "opacity 0.12s" },
          ".pipeline-node:hover .pipeline-node-actions": { opacity: 1 },
          ".react-flow__node.selected .pipeline-node-actions": { opacity: 1 },
        }}
      />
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
        <Tab value="pipeline" label={`Pipeline (${spec.inputs.length} inputs · ${blocks.length} blocks)`} />
        <Tab value="settings" label="Training settings" />
      </Tabs>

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
                ? result.warnings.length
                  ? "GraFlex accepts this training config, with warnings"
                  : "GraFlex accepts this training config"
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

        {tab === "pipeline" && (
          <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", px: 2, py: 0.75, borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}
            >
              <Button size="small" startIcon={<StorageIcon />} onClick={() => setAddInputOpen(true)}>
                Add input
              </Button>
              <Button size="small" startIcon={<AddIcon />} disabled={!schema} onClick={() => setAddMenu({ fromId: null })}>
                Add block
              </Button>
              <CanvasLegend />
            </Stack>

            {/* The canvas, framed with a margin so its edges are visible. */}
            <Box
              sx={{
                flexGrow: 1,
                position: "relative",
                minHeight: 0,
                m: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
                overflow: "hidden",
                bgcolor: "#f5f7fa",
              }}
            >
              <ReactFlow
                nodes={rfNodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onNodeDragStop={(_, __, moved) =>
                  setSpec((s) =>
                    s ? { ...s, layout: { ...s.layout, ...Object.fromEntries(moved.map((n) => [n.id, n.position])) } } : s,
                  )
                }
                nodesConnectable={false}
                onNodeClick={(_, node) => setSelectedId(node.id)}
                onPaneClick={() => setSelectedId(null)}
                fitView
                deleteKeyCode={null}
                proOptions={{ hideAttribution: true }}
              >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.5} color="#b4c0cc" />
                <Controls />
                <MiniMap pannable zoomable nodeStrokeWidth={2} />
              </ReactFlow>

              {blocks.length === 0 && inputs.length === 0 && (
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
                    Start from a dataset
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 560, textAlign: "center" }}>
                    Click “Add input” and pick a dataset (and its recipes). Then use the input's “+” to add a{" "}
                    <code>data</code> block, and keep adding from each block's “+” — e.g. project → graph → time → view →
                    loss. Validate checks it in GraFlex without running anything.
                  </Typography>
                </Box>
              )}

              {selectedInput && (
                <InputInspector
                  key={selectedInput.id}
                  input={selectedInput}
                  inputs={spec.inputs}
                  blocks={blocks}
                  datasets={datasetsQuery.data ?? []}
                  onChange={(next) => edit((s) => ({ ...s, inputs: s.inputs.map((i) => (i.id === next.id ? next : i)) }))}
                  onUnlink={(blockId) =>
                    setBlocks((list) => list.map((b) => (b.id === blockId ? { ...b, input: null } : b)))
                  }
                  onDelete={() => deleteNodeById(selectedInput.id)}
                  onClose={() => setSelectedId(null)}
                />
              )}

              {selected && schema && (
                <BlockInspector
                  key={selected.id}
                  block={selected}
                  index={selectedIndex}
                  blocks={blocks}
                  schema={schema}
                  inputs={spec.inputs}
                  datasets={datasetsQuery.data ?? []}
                  onAddDataBlock={(inputId) => addDataBlockFor(inputId, selected.id)}
                  onChange={(next) => setBlocks((list) => list.map((b) => (b.id === next.id ? next : b)))}
                  onRename={(next) => setBlocks((list) => renameBlock(list, selected.id, next, references))}
                  onMove={(delta) => moveBlock(selected.id, delta)}
                  onDelete={() => deleteNodeById(selected.id)}
                  onClose={() => setSelectedId(null)}
                />
              )}
            </Box>
          </Box>
        )}
      </Box>

      <BlockPickerDialog
        open={!!addMenu}
        schema={schema}
        context={addMenuContext}
        allowed={addMenuFromInput ? INPUT_KINDS : undefined}
        onPick={(kind) => addBlock(kind, addMenu?.fromId ?? null)}
        onClose={() => setAddMenu(null)}
      />
      <AddInputDialog
        open={addInputOpen}
        datasets={datasetsQuery.data ?? []}
        onClose={() => setAddInputOpen(false)}
        onCreate={createInput}
      />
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
    </Box>
  );
}
