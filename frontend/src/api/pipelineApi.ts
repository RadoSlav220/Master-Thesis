import { apiClient } from "./client";
import type {
  CreatePipelineRequest,
  Pipeline,
  UpdatePipelineRequest,
} from "../types";

export const pipelineApi = {
  list: async (): Promise<Pipeline[]> => {
    const { data } = await apiClient.get<Pipeline[]>("/pipelines");
    return data;
  },
  get: async (id: string): Promise<Pipeline> => {
    const { data } = await apiClient.get<Pipeline>(`/pipelines/${id}`);
    return data;
  },
  create: async (payload: CreatePipelineRequest): Promise<Pipeline> => {
    const { data } = await apiClient.post<Pipeline>("/pipelines", payload);
    return data;
  },
  update: async (id: string, payload: UpdatePipelineRequest): Promise<Pipeline> => {
    const { data } = await apiClient.put<Pipeline>(`/pipelines/${id}`, payload);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/pipelines/${id}`);
  },
};
