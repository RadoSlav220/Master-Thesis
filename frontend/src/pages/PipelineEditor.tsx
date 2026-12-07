import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  type Connection,
  type Edge,
  type Node,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  GlobalStyles,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";
import DeleteIcon from "@mui/icons-material/Delete";
import StorageIcon from "@mui/icons-material/Storage";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import { useDatasets, useFeatureSteps } from "../hooks/useDatasets";
import { useDeletePipeline, usePipeline, useUpdatePipeline } from "../hooks/usePipelines";
import SourceNode from "../components/pipeline/SourceNode";
import StepNode from "../components/pipeline/StepNode";
import MergeNode from "../components/pipeline/MergeNode";
import StepPickerDialog from "../components/pipeline/StepPickerDialog";
import SchemaFields from "../components/forms/SchemaFields";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { stepDescription, stepDisplayName } from "../utils/stepDisplay";
import type { Dataset, PipelineGraph, PipelineStep } from "../types";

const nodeTypes = { source: SourceNode, step: StepNode, merge: MergeNode };

/** Default edge look: a bright, thick, animated arrow so it reads on any canvas background. */
const EDGE_COLOR = "#1976d2";
const DEFAULT_EDGE = {
  type: "default" as const,
  animated: true,
  markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: EDGE_COLOR },
  style: { strokeWidth: 2.5, stroke: EDGE_COLOR },
};

/** Reveal a node's "+" button on hover or when selected (the button is otherwise hidden). */
const nodeHoverStyles = (
  <GlobalStyles
    styles={{
      ".pipeline-add-btn": { opacity: 0, transition: "opacity 0.12s" },
      ".pipeline-node:hover .pipeline-add-btn": { opacity: 1 },
      ".react-flow__node.selected .pipeline-add-btn": { opacity: 1 },
    }}
  />
);

let idCounter = 0;
/** A canvas-unique node id (stable within a session; not persisted as identity). */
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

/** The node whose "+" opened the step picker; the chosen step is chained downstream of it. */
type PickerTarget = { fromId: string } | null;

export default function PipelineEditor() {
  return (
    <ReactFlowProvider>
      <PipelineEditorInner />
    </ReactFlowProvider>
  );
}

function PipelineEditorInner() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const pipelineQuery = usePipeline(id ?? null);
  const datasetsQuery = useDatasets();
  const stepsQuery = useFeatureSteps();
  const update = useUpdatePipeline();
  const del = useDeletePipeline();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [name, setName] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [addDatasetAnchor, setAddDatasetAnchor] = useState<null | HTMLElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const seeded = useRef(false);

  // Seed canvas state from the loaded pipeline exactly once (first successful load).
  useEffect(() => {
    if (seeded.current || !pipelineQuery.data) return;
    const p = pipelineQuery.data;
    setName(p.name);
    const graph = p.graph ?? { nodes: [], edges: [] };
    setNodes(
      graph.nodes.map((n) => ({
        id: n.id,
        type: n.kind,
        position: n.position,
        data: { ...n.data },
      })),
    );
    setEdges(graph.edges.map((e) => ({ ...DEFAULT_EDGE, id: e.id, source: e.source, target: e.target })));
    seeded.current = true;
  }, [pipelineQuery.data, setNodes, setEdges]);

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) => addEdge({ ...DEFAULT_EDGE, id: nextId("e"), ...connection }, eds)),
    [setEdges],
  );

  // Open the step picker to chain a new feature node off the clicked node's "+".
  const openChainPicker = useCallback((fromId: string) => setPicker({ fromId }), []);

  const addDataset = (dataset: Dataset, colorIndex: number) => {
    const node: Node = {
      id: nextId("src"),
      type: "source",
      position: { x: 80, y: 80 + nodes.length * 30 },
      data: { datasetId: dataset.id, label: dataset.name, colorIndex },
    };
    setNodes((nds) => [...nds, node]);
    setAddDatasetAnchor(null);
  };

  // Average position of a set of nodes, used to place a spawned node sensibly.
  const centerOf = (ids: string[]) => {
    const picked = nodes.filter((n) => ids.includes(n.id));
    if (picked.length === 0) return { x: 200, y: 160 };
    const x = Math.max(...picked.map((n) => n.position.x));
    const y = picked.reduce((s, n) => s + n.position.y, 0) / picked.length;
    return { x: x + 260, y };
  };

  // Chain a feature node off the "+"-clicked node, wiring the upstream node into it.
  const spawnStepNode = (step: PipelineStep) => {
    if (!picker) return;
    const node: Node = {
      id: nextId("step"),
      type: "step",
      position: centerOf([picker.fromId]),
      data: { stepType: step.name, config: {} },
    };
    setNodes((nds) => [...nds, node]);
    setEdges((eds) => [
      ...eds,
      { ...DEFAULT_EDGE, id: nextId("e"), source: picker.fromId, target: node.id },
    ]);
    setSelectedNodeId(node.id);
    setPicker(null);
  };

  // Combine the selected nodes into one merge node — a join, not a feature step.
  const combineSelected = () => {
    if (selectedIds.length < 2) return;
    const node: Node = {
      id: nextId("merge"),
      type: "merge",
      position: centerOf(selectedIds),
      data: { label: "Merge" },
    };
    setNodes((nds) => [...nds, node]);
    setEdges((eds) => [
      ...eds,
      ...selectedIds.map((fromId) => ({ ...DEFAULT_EDGE, id: nextId("e"), source: fromId, target: node.id })),
    ]);
    setSelectedNodeId(node.id);
  };

  const updateSelectedConfig = (config: Record<string, unknown>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, config } } : n)),
    );
  };

  // Update an arbitrary data field on the selected node (e.g. a source/merge label).
  const updateSelectedData = (patch: Record<string, unknown>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    );
  };

  // Remove one node and every edge touching it.
  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setSelectedNodeId((cur) => (cur === nodeId ? null : cur));
    },
    [setNodes, setEdges],
  );

  // Remove every selected node and its edges (toolbar "Delete selected").
  const deleteSelected = () => {
    const ids = new Set(selectedIds);
    if (ids.size === 0) return;
    setNodes((nds) => nds.filter((n) => !ids.has(n.id)));
    setEdges((eds) => eds.filter((e) => !ids.has(e.source) && !ids.has(e.target)));
    setSelectedNodeId((cur) => (cur && ids.has(cur) ? null : cur));
    setSelectedIds([]);
  };

  // React Flow calls this from an effect on every selection change. Keep it stable and only
  // commit state when the set of ids actually changed — an inline handler that always calls
  // setState can drive a render storm that starves other updates (e.g. a route change).
  const onSelectionChange = useCallback(
    ({ nodes: sel }: { nodes: Node[] }) => {
      const next = sel.map((n) => n.id);
      setSelectedIds((prev) =>
        prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next,
      );
    },
    [],
  );

  // Attach the per-node "+" and delete handlers at render time; stripped again before saving.
  // Both handlers are stable (useCallback), so this only recomputes when the nodes change.
  const renderNodes = useMemo(
    () => nodes.map((n) => ({ ...n, data: { ...n.data, onAddFrom: openChainPicker, onDelete: deleteNode } })),
    [nodes, openChainPicker, deleteNode],
  );

  const serializeGraph = (): PipelineGraph => ({
    nodes: nodes.map((n) => {
      const { onAddFrom: _a, onDelete: _d, ...data } = n.data as Record<string, unknown>;
      return {
        id: n.id,
        kind: (n.type as "source" | "step" | "merge") ?? "step",
        position: n.position,
        data: data as PipelineGraph["nodes"][number]["data"],
      };
    }),
    edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
  });

  const save = () => {
    if (!id) return;
    update.mutate(
      { id, payload: { name: name.trim() || "Untitled pipeline", graph: serializeGraph() } },
      { onSuccess: () => setSaved(true) },
    );
  };

  const confirmDelete = () => {
    if (!id) return;
    del.mutate(id, { onSuccess: () => navigate("/pipelines") });
  };

  if (pipelineQuery.isLoading) return <CircularProgress />;
  if (pipelineQuery.isError || !pipelineQuery.data)
    return <Alert severity="error">Failed to load pipeline.</Alert>;

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedStep = stepsQuery.data?.find(
    (s) => s.name === (selectedNode?.data as { stepType?: string } | undefined)?.stepType,
  );
  const canCombine = selectedIds.length >= 2;

  return (
    // Fill the main content area: cancel the parent's p:3 padding on top/right/bottom (not left,
    // to keep clear of the nav drawer) and size to the viewport minus the 64px app bar.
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
      {nodeHoverStyles}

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
          sx={{ minWidth: 200 }}
          slotProps={{ input: { style: { fontSize: 18, fontWeight: 600 } } }}
        />
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        <Button
          size="small"
          startIcon={<StorageIcon />}
          onClick={(e) => setAddDatasetAnchor(e.currentTarget)}
        >
          Add dataset
        </Button>
        <Tooltip title={canCombine ? "" : "Select 2+ nodes to combine"}>
          <span>
            <Button
              size="small"
              startIcon={<CallMergeIcon />}
              disabled={!canCombine}
              onClick={combineSelected}
            >
              Combine selected{canCombine ? ` (${selectedIds.length})` : ""}
            </Button>
          </span>
        </Tooltip>
        <Tooltip title={selectedIds.length > 0 ? "" : "Select node(s) to delete"}>
          <span>
            <Button
              size="small"
              color="error"
              startIcon={<DeleteIcon />}
              disabled={selectedIds.length === 0}
              onClick={deleteSelected}
            >
              Delete selected{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </Button>
          </span>
        </Tooltip>
        <Box sx={{ flexGrow: 1 }} />
        <Button variant="contained" size="small" startIcon={<SaveIcon />} onClick={save} disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save"}
        </Button>
        <Tooltip title="Delete pipeline">
          <IconButton size="small" color="error" onClick={() => setDeleteOpen(true)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      {/* Add-dataset menu */}
      <Menu
        anchorEl={addDatasetAnchor}
        open={!!addDatasetAnchor}
        onClose={() => setAddDatasetAnchor(null)}
        slotProps={{ paper: { sx: { maxHeight: 360, minWidth: 220 } } }}
      >
        {(datasetsQuery.data ?? []).map((d, i) => (
          <MenuItem key={d.id} onClick={() => addDataset(d, i)}>
            {d.name}
          </MenuItem>
        ))}
        {(datasetsQuery.data?.length ?? 0) === 0 && (
          <MenuItem disabled>No datasets available</MenuItem>
        )}
      </Menu>

      {/* Canvas */}
      <Box sx={{ flexGrow: 1, position: "relative", minHeight: 0, bgcolor: "#f5f7fa" }}>
        <ReactFlow
          nodes={renderNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => setSelectedNodeId(node.id)}
          onPaneClick={() => setSelectedNodeId(null)}
          onSelectionChange={onSelectionChange}
          fitView
          deleteKeyCode={["Backspace", "Delete"]}
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={DEFAULT_EDGE}
          style={{ background: "#f5f7fa" }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.5} color="#b4c0cc" />
          <Controls />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => (n.type === "source" ? "#90caf9" : n.type === "merge" ? "#ce93d8" : "#1976d2")}
            nodeStrokeWidth={2}
          />
        </ReactFlow>

        {nodes.length === 0 && (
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
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Click “Add dataset”, then hover a node and press “+” to apply a feature step.
            </Typography>
          </Box>
        )}
      </Box>

      {/* Node inspector — an in-canvas panel to edit the selected node and delete it. */}
      {selectedNode && (
        <Paper
          elevation={8}
          sx={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            width: 340,
            p: 2,
            display: "flex",
            flexDirection: "column",
            borderLeft: "1px solid",
            borderColor: "divider",
            borderRadius: 0,
            zIndex: 5,
          }}
        >
          <Stack direction="row" sx={{ alignItems: "center", mb: 1 }}>
            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              {nodeTitle(selectedNode)}
            </Typography>
            <IconButton size="small" onClick={() => setSelectedNodeId(null)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Divider sx={{ mb: 2 }} />

          <Box sx={{ flexGrow: 1, overflowY: "auto" }}>
            {selectedNode.type === "source" && (
              <Stack spacing={2}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Dataset: <strong>{(selectedNode.data as { label?: string }).label ?? "—"}</strong>
                </Typography>
                <TextField
                  label="Label"
                  size="small"
                  fullWidth
                  value={(selectedNode.data as { label?: string }).label ?? ""}
                  onChange={(e) => updateSelectedData({ label: e.target.value })}
                />
              </Stack>
            )}

            {selectedNode.type === "merge" && (
              <Stack spacing={2}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Combines its incoming nodes into one. Chain a feature step off it with “+”.
                </Typography>
                <TextField
                  label="Label"
                  size="small"
                  fullWidth
                  value={(selectedNode.data as { label?: string }).label ?? ""}
                  onChange={(e) => updateSelectedData({ label: e.target.value })}
                />
              </Stack>
            )}

            {selectedNode.type === "step" && (
              <>
                {selectedStep && stepDescription(selectedStep.name) && (
                  <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                    {stepDescription(selectedStep.name)}
                  </Typography>
                )}
                {selectedStep ? (
                  <SchemaFields
                    schema={selectedStep.schema}
                    value={(selectedNode.data as { config?: Record<string, unknown> }).config ?? {}}
                    onChange={updateSelectedConfig}
                  />
                ) : (
                  <Alert severity="info">
                    Step parameters are unavailable — is GraFlex running? The node is still part of the graph.
                  </Alert>
                )}
              </>
            )}
          </Box>

          <Divider sx={{ my: 2 }} />
          <Button
            color="error"
            variant="outlined"
            startIcon={<DeleteIcon />}
            onClick={() => deleteNode(selectedNode.id)}
          >
            Delete node
          </Button>
        </Paper>
      )}

      {/* Step picker — chain a feature step off a node's "+" */}
      <StepPickerDialog
        open={!!picker}
        steps={stepsQuery.data ?? []}
        stepsError={stepsQuery.isError}
        onPick={spawnStepNode}
        onClose={() => setPicker(null)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete pipeline"
        message={`Delete "${name}"? This removes the whole graph.`}
        pending={del.isPending}
        onConfirm={confirmDelete}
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

/** A human title for the inspector drawer, by node kind. */
function nodeTitle(node: Node): string {
  if (node.type === "source") return (node.data as { label?: string }).label ?? "Dataset";
  if (node.type === "merge") return (node.data as { label?: string }).label ?? "Merge";
  const stepType = (node.data as { stepType?: string }).stepType;
  return stepType ? stepDisplayName(stepType) : "Feature step";
}
