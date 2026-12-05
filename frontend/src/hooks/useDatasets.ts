import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { datasetApi } from "../api/datasetApi";
import type {
  CreateDatasetRequest,
  DatasetVersion,
  PipelineStepSpec,
  StationMeasurementRenames,
  StationUploadMapping,
  UpdateDatasetRequest,
} from "../types";

const KEY = ["datasets"];

export function useDatasets() {
  return useQuery({ queryKey: KEY, queryFn: datasetApi.list });
}

export function useDataset(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: () => datasetApi.get(id as string),
    enabled: !!id,
  });
}

export function useCreateDataset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDatasetRequest) => datasetApi.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUploadStations() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      files: File[];
      name: string;
      mapping: StationUploadMapping;
      description?: string;
      renames?: StationMeasurementRenames;
    }) =>
      datasetApi.uploadStations(
        vars.files,
        vars.name,
        vars.mapping,
        vars.description,
        vars.renames,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDatasetStations(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "stations"],
    queryFn: () => datasetApi.getStations(id as string),
    enabled: !!id,
  });
}

export function useDatasetMeasurements(
  id: string | null,
  limit?: number,
  version: DatasetVersion = "raw",
) {
  return useQuery({
    queryKey: [...KEY, id, "measurements", limit, version],
    queryFn: () => datasetApi.getMeasurements(id as string, limit, version),
    enabled: !!id,
  });
}

export function useDatasetStats(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "stats"],
    queryFn: () => datasetApi.getStats(id as string),
    enabled: !!id,
  });
}

/** The cleaning steps GraFlex offers (global; drives the step dialog). */
export function useCleaningSteps() {
  return useQuery({ queryKey: ["cleaning-steps"], queryFn: datasetApi.listCleaningSteps });
}

/** Preview a cleaning recipe (writes nothing); returns a sample + per-step deltas. */
export function usePreviewClean(id: string) {
  return useMutation({
    mutationFn: (steps: PipelineStepSpec[]) => datasetApi.previewClean(id, steps),
  });
}

/** Commit a cleaning recipe; invalidates the dataset's queries so stats/EDA refresh. */
export function useCommitClean(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { steps: PipelineStepSpec[]; configName?: string }) =>
      datasetApi.commitClean(id, vars.steps, vars.configName),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, id] }),
  });
}

/** The cleaning recipe last committed for a dataset (its applied steps), or null if none. */
export function useCleaningRecipe(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "clean-recipe"],
    queryFn: () => datasetApi.getCleaningRecipe(id as string),
    enabled: !!id,
    retry: false,
  });
}

/** The feature-engineering steps GraFlex offers (global; drives the step dialog). */
export function useFeatureSteps() {
  return useQuery({ queryKey: ["feature-steps"], queryFn: datasetApi.listFeatureSteps });
}

/** Preview a feature recipe (writes nothing); returns a sample + per-step deltas. */
export function usePreviewFeatures(id: string) {
  return useMutation({
    mutationFn: (steps: PipelineStepSpec[]) => datasetApi.previewFeatures(id, steps),
  });
}

/** Commit a feature recipe; invalidates the dataset's queries so measurements/EDA refresh. */
export function useCommitFeatures(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { steps: PipelineStepSpec[]; configName?: string }) =>
      datasetApi.commitFeatures(id, vars.steps, vars.configName),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, id] }),
  });
}

/** The feature recipe last committed for a dataset (its applied steps), or null if none. */
export function useFeatureRecipe(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "feature-recipe"],
    queryFn: () => datasetApi.getFeatureRecipe(id as string),
    enabled: !!id,
    retry: false,
  });
}

/** A read-only EDA (data-quality) report for one version; enabled only when `id` is set. */
export function useEda(id: string | null, version: DatasetVersion) {
  return useQuery({
    queryKey: [...KEY, id, "eda", version],
    queryFn: () => datasetApi.runEda(id as string, version),
    enabled: !!id,
    retry: false,
  });
}

export function useDownloadDataset() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { blob, filename } = await datasetApi.download(id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
  });
}

export function useDeleteDataset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => datasetApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateDataset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; payload: UpdateDatasetRequest }) =>
      datasetApi.update(vars.id, vars.payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
