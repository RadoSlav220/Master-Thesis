import { apiClient } from "./client";
import type { TrainingSchema, TrainingValidation } from "../types";

/** GraFlex's training-config description and validation (nothing here runs training). */
export const trainingApi = {
  schema: async (): Promise<TrainingSchema> => {
    const { data } = await apiClient.get<TrainingSchema>("/training/schema");
    return data;
  },
  validate: async (body: {
    network: Record<string, unknown>;
    optimisation: Record<string, unknown>;
    split: Record<string, unknown>;
  }): Promise<TrainingValidation> => {
    const { data } = await apiClient.post<TrainingValidation>("/training/validate", body);
    return data;
  },
};
