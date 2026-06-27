"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type Modality = "image" | "video" | "speech" | "music";

interface PromptsFormState {
  modality: Modality;
  raw: string;
  style: string;
  model: string;

  setModality(m: Modality): void;
  setRaw(v: string): void;
  setStyle(v: string): void;
  setModel(v: string): void;
  reset(): void;
}

/**
 * Store persistido para formulario de Prompts.
 */
export const usePromptsFormStore = create<PromptsFormState>()(
  persist(
    (set) => ({
      modality: "image",
      raw: "",
      style: "",
      model: "MiniMax-M3",

      setModality: (modality) => set({ modality }),
      setRaw: (raw) => set({ raw }),
      setStyle: (style) => set({ style }),
      setModel: (model) => set({ model }),
      reset: () =>
        set({
          modality: "image",
          raw: "",
          style: "",
          model: "MiniMax-M3",
        }),
    }),
    {
      name: "minimax.prompts-form",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        modality: state.modality,
        raw: state.raw,
        style: state.style,
        model: state.model,
      }),
    },
  ),
);