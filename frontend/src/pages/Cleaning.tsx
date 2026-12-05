import {
  Alert,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/common/PageHeader";
import { useDatasets } from "../hooks/useDatasets";

/**
 * The cleaning landing page: a table of all datasets. Choose one to open its per-dataset
 * cleaning page, where its raw measurements are cleaned into a cleaned version.
 */
export default function Cleaning() {
  const datasets = useDatasets();
  const navigate = useNavigate();

  const open = (id: string) => navigate(`/cleaning/${id}`);

  return (
    <>
      <PageHeader title="Cleaning" />
      <Typography variant="body1" sx={{ mb: 3 }}>
        Choose a dataset to clean its raw measurements into a cleaned version.
      </Typography>

      {datasets.isLoading && <CircularProgress />}
      {datasets.isError && <Alert severity="error">Failed to load datasets.</Alert>}

      {datasets.data && datasets.data.length === 0 && (
        <Alert severity="info">No datasets yet — upload one from the Datasets page.</Alert>
      )}

      {datasets.data && datasets.data.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {datasets.data.map((d) => (
                <TableRow
                  key={d.id}
                  hover
                  onClick={() => open(d.id)}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {d.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                      <Typography variant="body2" sx={{}}>
                        {d.type}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      {d.description || "—"}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      endIcon={<ChevronRightIcon />}
                      onClick={(e) => {
                        e.stopPropagation();
                        open(d.id);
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
    </>
  );
}
