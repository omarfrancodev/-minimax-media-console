"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type SpeechModel = "speech-2.8-turbo" | "speech-2.8-hd" | "speech-2.6-turbo" | "speech-2.6-hd";
export type SpeechFormat = "mp3" | "wav" | "pcm" | "flac";

interface SpeechFormState {
  text: string;
  model: SpeechModel;
  voiceId: string;
  format: SpeechFormat;
  speed: number;
  volume: number;
  pitch: number;

  setText(v: string): void;
  setModel(m: SpeechModel): void;
  setVoiceId(v: string): void;
  setFormat(f: SpeechFormat): void;
  setSpeed(s: number): void;
  setVolume(v: number): void;
  setPitch(p: number): void;
  reset(): void;
}

/**
 * Store persistido para formulario de Speech / TTS.
 * Outputs (lastResponse, audio URL) NO se persisten.
 */
export const useSpeechFormStore = create<SpeechFormState>()(
  persist(
    (set) => ({
      text: "",
      model: "speech-2.8-turbo",
      voiceId: "English_expressive_narrator",
      format: "mp3",
      speed: 1,
      volume: 1,
      pitch: 0,

      setText: (text) => set({ text }),
      setModel: (model) => set({ model }),
      setVoiceId: (voiceId) => set({ voiceId }),
      setFormat: (format) => set({ format }),
      setSpeed: (speed) => set({ speed: Math.max(0.5, Math.min(2, speed)) }),
      setVolume: (volume) => set({ volume: Math.max(0, Math.min(10, volume)) }),
      setPitch: (pitch) => set({ pitch: Math.max(-12, Math.min(12, pitch)) }),
      reset: () =>
        set({
          text: "",
          model: "speech-2.8-turbo",
          voiceId: "English_expressive_narrator",
          format: "mp3",
          speed: 1,
          volume: 1,
          pitch: 0,
        }),
    }),
    {
      name: "minimax.speech-form",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        text: state.text,
        model: state.model,
        voiceId: state.voiceId,
        format: state.format,
        speed: state.speed,
        volume: state.volume,
        pitch: state.pitch,
      }),
    },
  ),
);