"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type ImageModel = "image-01" | "image-01-live";

export interface SubjectRefState {
  /** ID local (no persistente) */
  id: string;
  /** Nombre legible para mostrar en UI */
  name?: string;
  /** Data URL opcional para preview (NO se persiste para evitar inflar localStorage) */
  dataUrl?: string;
  /** file_id del provider (si fue subido) */
  fileId?: number;
}

interface ImageFormState {
  prompt: string;
  refined: string;
  model: ImageModel;
  aspectRatio: string;
  width?: number;
  height?: number;
  n: number;
  seed?: number;
  usePromptOptimizer: boolean;
  subjectReferences: SubjectRefState[];

  // Acciones
  setPrompt(v: string): void;
  setRefined(v: string): void;
  setModel(m: ImageModel): void;
  setAspect(a: string): void;
  setWidth(w?: number): void;
  setHeight(h?: number): void;
  setN(n: number): void;
  setSeed(s?: number): void;
  setUsePromptOptimizer(b: boolean): void;
  addSubjectRef(ref: SubjectRefState): void;
  removeSubjectRef(id: string): void;
  setSubjectRefs(refs: SubjectRefState[]): void;
  reset(): void;
}

/**
 * Store Zustand persistido para el formulario de imagen.
 *
 * Reglas de persistencia:
 *   - NO persistimos `dataUrl` (puede inflar localStorage).
 *   - Sí persistimos `fileId` (es pequeño, permite restaurar preview via fetch).
 *   - Outputs (lastResponse, etc.) NO se persisten.
 */
export const useImageFormStore = create<ImageFormState>()(
  persist(
    (set) => ({
      prompt: "",
      refined: "",
      model: "image-01",
      aspectRatio: "1:1",
      width: undefined,
      height: undefined,
      n: 1,
      seed: undefined,
      usePromptOptimizer: true,
      subjectReferences: [],

      setPrompt: (prompt) => set({ prompt }),
      setRefined: (refined) => set({ refined }),
      setModel: (model) => set({ model }),
      setAspect: (aspectRatio) => set({ aspectRatio }),
      setWidth: (width) => set({ width }),
      setHeight: (height) => set({ height }),
      setN: (n) => set({ n: Math.max(1, Math.min(9, n)) }),
      setSeed: (seed) => set({ seed }),
      setUsePromptOptimizer: (usePromptOptimizer) => set({ usePromptOptimizer }),
      addSubjectRef: (ref) =>
        set((s) => ({ subjectReferences: [...s.subjectReferences, ref] })),
      removeSubjectRef: (id) =>
        set((s) => ({ subjectReferences: s.subjectReferences.filter((r) => r.id !== id) })),
      setSubjectRefs: (subjectReferences) => set({ subjectReferences }),
      reset: () =>
        set({
          prompt: "",
          refined: "",
          model: "image-01",
          aspectRatio: "1:1",
          width: undefined,
          height: undefined,
          n: 1,
          seed: undefined,
          usePromptOptimizer: true,
          subjectReferences: [],
        }),
    }),
    {
      name: "minimax.image-form",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        prompt: state.prompt,
        refined: state.refined,
        model: state.model,
        aspectRatio: state.aspectRatio,
        width: state.width,
        height: state.height,
        n: state.n,
        seed: state.seed,
        usePromptOptimizer: state.usePromptOptimizer,
        subjectReferences: state.subjectReferences.map((r) => ({
          id: r.id,
          name: r.name,
          fileId: r.fileId,
          // dataUrl intencionalmente excluido
        })),
      }),
    },
  ),
);