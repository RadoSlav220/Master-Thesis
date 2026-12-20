import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { datasetApi } from "../api/datasetApi";
import type {
  RecipeRef,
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

/** The feature-engineering steps GraFlex offers (global; drives the pipeline node palette). */
export function useFeatureSteps() {
  return useQuery({ queryKey: ["feature-steps"], queryFn: datasetApi.listFeatureSteps });
}

/**
 * Preview a cleaning recipe against a reference dataset (writes nothing); returns a sample,
 * per-step deltas, and column warnings. The dataset is a mutation variable because the
 * recipe editor lets the user switch reference datasets.
 */
export function usePreviewClean() {
  return useMutation({
    mutationFn: (vars: { datasetId: string; steps: PipelineStepSpec[] }) =>
      datasetApi.previewClean(vars.datasetId, vars.steps),
  });
}

/** Analyze a cleaning recipe against a reference dataset (writes nothing): EDA of the result. */
export function useAnalyzeClean() {
  return useMutation({
    mutationFn: (vars: { datasetId: string; steps: PipelineStepSpec[] }) =>
      datasetApi.analyzeClean(vars.datasetId, vars.steps),
  });
}

/**
 * Preview a feature recipe against a reference dataset (writes nothing). With a
 * `cleaningRecipe` the raw data is cleaned by that saved recipe in memory first.
 */
export function usePreviewFeatures() {
  return useMutation({
    mutationFn: (vars: { datasetId: string; steps: PipelineStepSpec[]; cleaningRecipe: RecipeRef | null }) =>
      datasetApi.previewFeatures(vars.datasetId, vars.steps, vars.cleaningRecipe),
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
