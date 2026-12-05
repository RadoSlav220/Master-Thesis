import {
  Alert,
  Button,
  CircularProgress,
  Step,
  StepButton,
  Stepper,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LockIcon from "@mui/icons-material/Lock";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../components/common/PageHeader";
import CleaningSection from "../components/forms/CleaningSection";
import FeatureSection from "../components/forms/FeatureSection";
import { useDataset, useEda } from "../hooks/useDatasets";
import { isStationDataset } from "../utils/datasetHelpers";

/**
 * The per-dataset pipeline view: two stages run in sequence over the dataset's measurements —
 * Clean (raw → cleaned), then Feature engineering (cleaned → features). Presented as a stepper
 * because the stages are a dependency chain, not free peers: the Features step is locked until a
 * cleaned version exists (matching GraFlex's raw→cleaned→features dependency). Only the active
 * step's stage renders, keeping the page short.
 */
export default function PipelineDataset() {
  const { datasetId = "" } = useParams();
  const navigate = useNavigate();
  const dataset = useDataset(datasetId);
  const [activeStep, setActiveStep] = useState(0);

  const isStation = dataset.data ? isStationDataset(dataset.data) : false;

  // A cleaned version must exist before features can run. EDA on `cleaned` succeeds once it
  // does, and errors (4xx) while it doesn't — a cheap probe for the lock.
  const cleanedEda = useEda(isStation ? datasetId : null, "cleaned");
  const cleanedReady = cleanedEda.isSuccess;

  // The Features step is only reachable once a cleaned version exists; guard against landing on
  // it (e.g. after a cleaned version is dropped) by falling back to the Clean step.
  const effectiveStep = activeStep === 1 && !cleanedReady ? 0 : activeStep;

  return (
    <>
      <PageHeader title="Pipeline" />
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/pipeline")}>
          Back to pipeline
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

          {isStation && (
            <>
              <Stepper nonLinear activeStep={effectiveStep} sx={{ maxWidth: 520 }}>
                <Step>
                  <StepButton onClick={() => setActiveStep(0)}>Clean</StepButton>
                </Step>
                <Step completed={false}>
                  <StepButton
                    onClick={() => setActiveStep(1)}
                    disabled={!cleanedReady}
                    icon={cleanedReady ? undefined : <LockIcon fontSize="small" />}
                    optional={
                      !cleanedReady && (
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          commit a cleaned version first
                        </Typography>
                      )
                    }
                  >
                    Feature engineering
                  </StepButton>
                </Step>
              </Stepper>

              {effectiveStep === 0 && <CleaningSection datasetId={datasetId} />}
              {effectiveStep === 1 && <FeatureSection datasetId={datasetId} />}
            </>
          )}
        </Stack>
      )}
    </>
  );
}
