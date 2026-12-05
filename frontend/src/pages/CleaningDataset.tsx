import { Alert, Button, CircularProgress, Stack, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../components/common/PageHeader";
import CleaningSection from "../components/forms/CleaningSection";
import { useDataset } from "../hooks/useDatasets";
import { isStationDataset } from "../utils/datasetHelpers";

/**
 * The per-dataset cleaning view: build a recipe of GraFlex cleaning steps and run it over the
 * dataset's raw measurements to produce a cleaned version (raw → cleaned).
 */
export default function CleaningDataset() {
  const { datasetId = "" } = useParams();
  const navigate = useNavigate();
  const dataset = useDataset(datasetId);

  const isStation = dataset.data ? isStationDataset(dataset.data) : false;

  return (
    <>
      <PageHeader title="Cleaning" />
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/cleaning")}>
          Back to cleaning
        </Button>
      </Stack>

      {dataset.isLoading && <CircularProgress />}
      {dataset.isError && <Alert severity="error">Failed to load dataset.</Alert>}

      {dataset.data && (
        <Stack spacing={3} sx={{}}>
          <Typography variant="h5" sx={{}}>
            {dataset.data.name}
          </Typography>

          {!isStation && (
            <Alert severity="info">
              This dataset has no station measurements to process.
            </Alert>
          )}

          {isStation && <CleaningSection datasetId={datasetId} />}
        </Stack>
      )}
    </>
  );
}
