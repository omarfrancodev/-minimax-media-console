"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type FilesView = "gallery" | "table";
export type FilesModalityFilter = "all" | "image" | "video" | "speech" | "music";

interface FilesViewState {
  view: FilesView;
  modality: FilesModalityFilter;
  search: string;

  setView(v: FilesView): void;
  toggleView(): void;
  setModality(m: FilesModalityFilter): void;
  setSearch(s: string): void;
  reset(): void;
}

/**
 * Store persistido para la vista de Files (gallery/table + filtros).
 *
 * Reglas de persistencia:
 *   - Solo inputs del usuario se persisten (view, modality, search).
 *   - El estado de paginación no se persiste (se recomputa por filtros).
 */
export const useFilesViewStore = create<FilesViewState>()(
  persist(
    (set, get) => ({
      view: "gallery",
      modality: "all",
      search: "",

      setView: (view) => set({ view }),
      toggleView: () => set({ view: get().view === "gallery" ? "table" : "gallery" }),
      setModality: (modality) => set({ modality }),
      setSearch: (search) => set({ search }),
      reset: () => set({ view: "gallery", modality: "all", search: "" }),
    }),
    {
      name: "minimax.files-view",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        view: state.view,
        modality: state.modality,
        search: state.search,
      }),
    },
  ),
);