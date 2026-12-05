import { apiClient } from "./client";
import type {
  CreateDatasetRequest,
  Dataset,
  DatasetStats,
  DatasetVersion,
  EdaReport,
  Measurement,
  PipelinePreview,
  PipelineRecipe,
  PipelineResult,
  PipelineStep,
  PipelineStepSpec,
  Station,
  StationMeasurementRenames,
  StationUploadMapping,
  UpdateDatasetRequest,
} from "../types";

export const datasetApi = {
  list: async (): Promise<Dataset[]> => {
    const { data } = await apiClient.get<Dataset[]>("/datasets");
    return data;
  },
  get: async (id: string): Promise<Dataset> => {
    const { data } = await apiClient.get<Dataset>(`/datasets/${id}`);
    return data;
  },
  create: async (payload: CreateDatasetRequest): Promise<Dataset> => {
    const { data } = await apiClient.post<Dataset>("/datasets", payload);
    return data;
  },
  uploadStations: async (
    files: File[],
    name: string,
    mapping: StationUploadMapping,
    description?: string,
    renames?: StationMeasurementRenames,
  ): Promise<Dataset> => {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    form.append("name", name);
    form.append("mapping", JSON.stringify(mapping));
    if (description) form.append("description", description);
    if (renames && Object.keys(renames).length > 0) {
      form.append("renames", JSON.stringify(renames));
    }
    const { data } = await apiClient.post<Dataset>("/datasets/upload-stations", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },
  getStations: async (id: string): Promise<Station[]> => {
    const { data } = await apiClient.get<Station[]>(`/datasets/${id}/stations`);
    return data;
  },
  getMeasurements: async (
    id: string,
    limit?: number,
    version?: DatasetVersion,
  ): Promise<Measurement[]> => {
    const params: Record<string, string | number> = {};
    if (limit) params.limit = limit;
    if (version) params.version = version;
    const { data } = await apiClient.get<Measurement[]>(`/datasets/${id}/measurements`, {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return data;
  },
  getStats: async (id: string): Promise<DatasetStats> => {
    const { data } = await apiClient.get<DatasetStats>(`/datasets/${id}/stats`);
    return data;
  },
  listCleaningSteps: async (): Promise<PipelineStep[]> => {
    const { data } = await apiClient.get<PipelineStep[]>("/datasets/cleaning/steps");
    return data;
  },
  previewClean: async (id: string, steps: PipelineStepSpec[]): Promise<PipelinePreview> => {
    const { data } = await apiClient.post<PipelinePreview>(`/datasets/${id}/clean/preview`, {
      steps,
    });
    return data;
  },
  commitClean: async (
    id: string,
    steps: PipelineStepSpec[],
    configName?: string,
  ): Promise<PipelineResult> => {
    const { data } = await apiClient.post<PipelineResult>(`/datasets/${id}/clean`, {
      config: { steps },
      configName: configName || null,
    });
    return data;
  },
  getCleaningRecipe: async (id: string): Promise<PipelineRecipe | null> => {
    const { data } = await apiClient.get<PipelineRecipe | null>(`/datasets/${id}/clean/recipe`);
    return data ?? null;
  },
  listFeatureSteps: async (): Promise<PipelineStep[]> => {
    const { data } = await apiClient.get<PipelineStep[]>("/datasets/feature/steps");
    return data;
  },
  previewFeatures: async (id: string, steps: PipelineStepSpec[]): Promise<PipelinePreview> => {
    const { data } = await apiClient.post<PipelinePreview>(`/datasets/${id}/features/preview`, {
      steps,
    });
    return data;
  },
  commitFeatures: async (
    id: string,
    steps: PipelineStepSpec[],
    configName?: string,
  ): Promise<PipelineResult> => {
    const { data } = await apiClient.post<PipelineResult>(`/datasets/${id}/features`, {
      config: { steps },
      configName: configName || null,
    });
    return data;
  },
  getFeatureRecipe: async (id: string): Promise<PipelineRecipe | null> => {
    const { data } = await apiClient.get<PipelineRecipe | null>(`/datasets/${id}/features/recipe`);
    return data ?? null;
  },
  runEda: async (id: string, version: DatasetVersion): Promise<EdaReport> => {
    const { data } = await apiClient.get<EdaReport>(`/datasets/${id}/eda`, {
      params: { version },
    });
    return data;
  },
  download: async (id: string): Promise<{ blob: Blob; filename: string }> => {
    const response = await apiClient.get(`/datasets/${id}/download`, { responseType: "blob" });
    const disposition = response.headers["content-disposition"] as string | undefined;
    const match = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^"';]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : `dataset-${id}`;
    return { blob: response.data as Blob, filename };
  },
  update: async (id: string, payload: UpdateDatasetRequest): Promise<Dataset> => {
    const { data } = await apiClient.put<Dataset>(`/datasets/${id}`, payload);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/datasets/${id}`);
  },
};
