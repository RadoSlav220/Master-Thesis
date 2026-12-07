import { useAnalyzeClean, useCleaningRecipe, useCleaningSteps, useCommitClean, usePreviewClean } from "../../hooks/useDatasets";
import StageSection from "./StageSection";

interface CleaningSectionProps {
  datasetId: string;
}

/**
 * The cleaning stage: build a recipe of GraFlex cleaning steps and run it over the dataset's
 * raw measurements to produce a cleaned version. A thin wrapper over {@link StageSection} wired
 * to the cleaning hooks (raw → cleaned).
 */
export default function CleaningSection({ datasetId }: CleaningSectionProps) {
  return (
    <StageSection
      datasetId={datasetId}
      title="Cleaning"
      description="Build a cleaning recipe, preview its effect (nothing is written), then commit to produce a cleaned version. The raw data is never changed."
      outputNoun="cleaned"
      sourceVersion="raw"
      outputVersion="cleaned"
      stepsQuery={useCleaningSteps()}
      recipeQuery={useCleaningRecipe(datasetId)}
      preview={usePreviewClean(datasetId)}
      analyze={useAnalyzeClean(datasetId)}
      commit={useCommitClean(datasetId)}
    />
  );
}
