import { create } from "zustand";

interface SelectionState {
  selectedDatasetId: string | null;
  setSelectedDataset: (id: string | null) => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedDatasetId: null,
  setSelectedDataset: (id) => set({ selectedDatasetId: id }),
}));
