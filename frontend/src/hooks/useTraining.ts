import { useMutation, useQuery } from "@tanstack/react-query";
import { trainingApi } from "../api/trainingApi";

/** What a training config can hold, from GraFlex; static for a server's lifetime. */
export function useTrainingSchema() {
  return useQuery({ queryKey: ["training-schema"], queryFn: trainingApi.schema, staleTime: Infinity });
}

/** Validate a training config (loads it as a run would; trains nothing). */
export function useValidateTraining() {
  return useMutation({ mutationFn: trainingApi.validate });
}
