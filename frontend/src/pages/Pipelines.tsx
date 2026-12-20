import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/common/PageHeader";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { useCreatePipeline, useDeletePipeline, usePipelines } from "../hooks/usePipelines";
import { emptySpec, parseSpec } from "../components/training/spec";
import type { Pipeline } from "../types";

/**
 * A table of pipelines, with create + delete. Opening one navigates to its editor: inputs
 * (dataset + recipes) and the modelled training stage.
 */
export default function Pipelines() {
  const [createOpen, setCreateOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Pipeline | null>(null);
  const { data, isLoading, isError } = usePipelines();
  const del = useDeletePipeline();
  const navigate = useNavigate();

  const confirmDelete = () => {
    if (!toDelete) return;
    del.mutate(toDelete.id, { onSuccess: () => setToDelete(null) });
  };

  return (
    <>
      <PageHeader
        title="Pipelines"
        action={{ label: "Create Pipeline", onClick: () => setCreateOpen(true), icon: <AddIcon /> }}
      />

      {isLoading && <CircularProgress />}
      {isError && <Alert severity="error">Failed to load pipelines.</Alert>}
      {data && (
        <Paper>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Inputs</TableCell>
                <TableCell align="right">Blocks</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((p) => (
                <TableRow
                  key={p.id}
                  hover
                  onClick={() => navigate(`/pipelines/${p.id}`)}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <AccountTreeIcon fontSize="small" color="action" />
                      <span>{p.name}</span>
                    </Stack>
                  </TableCell>
                  <TableCell>{p.description ?? "—"}</TableCell>
                  <TableCell align="right">
                    <Chip size="small" label={parseSpec(p.graph).spec.inputs.length} variant="outlined" />
                  </TableCell>
                  <TableCell align="right">
                    <Chip size="small" label={parseSpec(p.graph).spec.network.blocks.length} variant="outlined" />
                  </TableCell>
                  <TableCell>{new Date(p.createdAt).toLocaleString()}</TableCell>
                  <TableCell>{p.updatedAt ? new Date(p.updatedAt).toLocaleString() : "—"}</TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      aria-label="delete pipeline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setToDelete(p);
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    No pipelines yet — create one to combine datasets and recipes and model its training stage.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      )}

      <CreatePipelineDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => navigate(`/pipelines/${id}`)}
      />
      <ConfirmDialog
        open={!!toDelete}
        title="Delete pipeline"
        message={`Delete "${toDelete?.name}"? This removes the whole graph.`}
        pending={del.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

/**
 * Name + description dialog that creates an empty pipeline, then hands back its id so the
 * caller can open the editor.
 */
function CreatePipelineDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useCreatePipeline();

  const reset = () => {
    setName("");
    setDescription("");
    create.reset();
  };

  const submit = () => {
    if (!name.trim()) return;
    create.mutate(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        graph: emptySpec(),
      },
      {
        onSuccess: (pipeline) => {
          reset();
          onClose();
          onCreated(pipeline.id);
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Create pipeline</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Name"
            size="small"
            fullWidth
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <TextField
            label="Description"
            size="small"
            fullWidth
            multiline
            minRows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {create.isError && <Alert severity="error">Failed to create pipeline.</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!name.trim() || create.isPending}>
          {create.isPending ? "Creating…" : "Create"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
