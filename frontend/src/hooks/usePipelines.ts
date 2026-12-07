import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pipelineApi } from "../api/pipelineApi";
import type { CreatePipelineRequest, UpdatePipelineRequest } from "../types";

const KEY = ["pipelines"];

export function usePipelines() {
  return useQuery({ queryKey: KEY, queryFn: pipelineApi.list });
}

export function usePipeline(id: string | null) {
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: () => pipelineApi.get(id as string),
    enabled: !!id,
  });
}

export function useCreatePipeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePipelineRequest) => pipelineApi.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdatePipeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; payload: UpdatePipelineRequest }) =>
      pipelineApi.update(vars.id, vars.payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: [...KEY, vars.id] });
    },
  });
}

export function useDeletePipeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => pipelineApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
