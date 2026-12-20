import type { RecipeStage } from "../../types";

/** What differs between the stages that have a recipe library; everything else is shared. */
export interface StageDefinition {
  stage: RecipeStage;
  /** Nav/page title, e.g. "Cleaning". */
  title: string;
  /** Route prefix of the library and editor, e.g. "/cleaning". */
  basePath: string;
  /** One-line intro on the library page. */
  intro: string;
  /** What the preview's result is called, e.g. "cleaned". */
  outputNoun: string;
}

export const CLEANING_STAGE: StageDefinition = {
  stage: "cleaning",
  title: "Cleaning",
  basePath: "/cleaning",
  intro:
    "Reusable cleaning recipes. A recipe isn't tied to a dataset: build it once, preview it against any dataset, and apply it later in a pipeline.",
  outputNoun: "cleaned",
};

export const FEATURES_STAGE: StageDefinition = {
  stage: "features",
  title: "Features",
  basePath: "/features",
  intro:
    "Reusable feature-engineering recipes. Preview one against any raw dataset after a cleaning recipe of your choice — the whole chain runs in memory — and use it later in a pipeline.",
  outputNoun: "feature",
};
