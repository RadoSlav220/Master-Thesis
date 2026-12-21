import { apiClient } from "./client";
import type { PipelineStepSpec, Recipe, RecipeStage } from "../types";

const base = (stage: RecipeStage) => `/${stage}/recipes`;
const path = (stage: RecipeStage, name: string) => `${base(stage)}/${encodeURIComponent(name)}`;

/** A stage's reusable recipe library (named, versioned, not bound to any dataset). */
export const recipeApi = {
  list: async (stage: RecipeStage): Promise<Recipe[]> => {
    const { data } = await apiClient.get<Recipe[]>(base(stage));
    return data;
  },
  get: async (stage: RecipeStage, name: string, version: number | "latest" = "latest"): Promise<Recipe> => {
    const { data } = await apiClient.get<Recipe>(path(stage, name), { params: { version } });
    return data;
  },
  versions: async (stage: RecipeStage, name: string): Promise<Recipe[]> => {
    const { data } = await apiClient.get<Recipe[]>(`${path(stage, name)}/versions`);
    return data;
  },
  /** Save a new version of `name` (no-op if unchanged), or with `createOnly` a new recipe (409 if taken). */
  save: async (
    stage: RecipeStage,
    vars: { name: string; steps: PipelineStepSpec[]; createOnly: boolean },
  ): Promise<Recipe> => {
    const { data } = await apiClient.post<Recipe>(base(stage), {
      name: vars.name,
      config: { steps: vars.steps },
      createOnly: vars.createOnly,
    });
    return data;
  },
  remove: async (stage: RecipeStage, name: string): Promise<void> => {
    await apiClient.delete(path(stage, name));
  },
};
