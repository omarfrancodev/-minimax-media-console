"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type MusicModel =
  | "music-2.6"
  | "music-cover"
  | "music-2.6-free"
  | "music-cover-free";

interface MusicFormState {
  prompt: string;
  lyrics: string;
  model: MusicModel;
  isInstrumental: boolean;
  lyricsOptimizer: boolean;

  setPrompt(v: string): void;
  setLyrics(v: string): void;
  setModel(m: MusicModel): void;
  setIsInstrumental(b: boolean): void;
  setLyricsOptimizer(b: boolean): void;
  reset(): void;
}

/**
 * Store persistido para formulario de Music.
 */
export const useMusicFormStore = create<MusicFormState>()(
  persist(
    (set) => ({
      prompt: "",
      lyrics: "",
      model: "music-2.6",
      isInstrumental: false,
      lyricsOptimizer: false,

      setPrompt: (prompt) => set({ prompt }),
      setLyrics: (lyrics) => set({ lyrics }),
      setModel: (model) => set({ model }),
      setIsInstrumental: (isInstrumental) => set({ isInstrumental }),
      setLyricsOptimizer: (lyricsOptimizer) => set({ lyricsOptimizer }),
      reset: () =>
        set({
          prompt: "",
          lyrics: "",
          model: "music-2.6",
          isInstrumental: false,
          lyricsOptimizer: false,
        }),
    }),
    {
      name: "minimax.music-form",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        prompt: state.prompt,
        lyrics: state.lyrics,
        model: state.model,
        isInstrumental: state.isInstrumental,
        lyricsOptimizer: state.lyricsOptimizer,
      }),
    },
  ),
);