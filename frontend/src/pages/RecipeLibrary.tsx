import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DeleteIcon from "@mui/icons-material/Delete";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ConfirmDialog from "../components/common/ConfirmDialog";
import PageHeader from "../components/common/PageHeader";
import { errorMessage } from "../components/recipe/format";
import type { StageDefinition } from "../components/recipe/stages";
import { useDeleteRecipe, useRecipes } from "../hooks/useRecipes";

/**
 * A stage's recipe library (cleaning or features): every reusable recipe, latest version.
 * Recipes are not bound to any dataset — open one to edit it and preview it against any
 * dataset; pipelines apply them later.
 */
export default function RecipeLibrary({ definition }: { definition: StageDefinition }) {
  const { stage, title, basePath, intro } = definition;
  const recipes = useRecipes(stage);
  const remove = useDeleteRecipe(stage);
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<string | null>(null);

  const open = (name: string) => navigate(`${basePath}/${encodeURIComponent(name)}`);

  return (
    <>
      <PageHeader
        title={title}
        action={{ label: "New recipe", icon: <AddIcon />, onClick: () => navigate(`${basePath}/new`) }}
      />
      <Typography variant="body1" sx={{ mb: 3 }}>
        {intro}
      </Typography>

      {recipes.isLoading && <CircularProgress />}
      {recipes.isError && <Alert severity="error">Failed to load recipes.</Alert>}
      {remove.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(remove.error, "Failed to delete the recipe.")}
        </Alert>
      )}

      {recipes.data && recipes.data.length === 0 && (
        <Alert severity="info">No recipes yet — click “New recipe” to build the first one.</Alert>
      )}

      {recipes.data && recipes.data.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Version</TableCell>
                <TableCell>Steps</TableCell>
                <TableCell>Last saved</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recipes.data.map((r) => (
                <TableRow key={r.name} hover onClick={() => open(r.name)} sx={{ cursor: "pointer" }}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {r.name}
                    </Typography>
                  </TableCell>
                  <TableCell>v{r.version}</TableCell>
                  <TableCell>{r.config.steps?.length ?? 0}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      {r.created_at ? new Date(r.created_at).toLocaleString() : "—"}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <IconButton
                      size="small"
                      aria-label={`Delete ${r.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setToDelete(r.name);
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                    <Button
                      size="small"
                      endIcon={<ChevronRightIcon />}
                      onClick={(e) => {
                        e.stopPropagation();
                        open(r.name);
                      }}
                    >
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete recipe"
        message={`Delete “${toDelete}” and all of its versions? This cannot be undone.`}
        pending={remove.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete, { onSettled: () => setToDelete(null) });
        }}
      />
    </>
  );
}
