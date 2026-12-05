import { useCommitFeatures, useFeatureRecipe, useFeatureSteps, usePreviewFeatures } from "../../hooks/useDatasets";
import StageSection from "./StageSection";

interface FeatureSectionProps {
  datasetId: string;
}

/**
 * The feature-engineering stage: build a recipe of GraFlex feature steps and run it over the
 * dataset's cleaned measurements to produce a features version. A thin wrapper over
 * {@link StageSection} wired to the feature hooks (cleaned → features).
 */
export default function FeatureSection({ datasetId }: FeatureSectionProps) {
  return (
    <StageSection
      datasetId={datasetId}
      title="Feature engineering"
      description="Build a feature recipe over the cleaned data, preview its effect (nothing is written), then commit to produce a features version. The cleaned data is never changed."
      outputNoun="features"
      sourceVersion="cleaned"
      outputVersion="features"
      stepsQuery={useFeatureSteps()}
      recipeQuery={useFeatureRecipe(datasetId)}
      preview={usePreviewFeatures(datasetId)}
      commit={useCommitFeatures(datasetId)}
    />
  );
}
