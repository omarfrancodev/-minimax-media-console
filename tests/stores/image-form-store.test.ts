// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { useImageFormStore } from "@/stores/use-image-form-store";

describe("useImageFormStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useImageFormStore.getState().reset();
  });

  it("estado inicial es vacío con defaults razonables", () => {
    const s = useImageFormStore.getState();
    expect(s.prompt).toBe("");
    expect(s.model).toBe("image-01");
    expect(s.aspectRatio).toBe("1:1");
    expect(s.n).toBe(1);
    expect(s.usePromptOptimizer).toBe(true);
    expect(s.subjectReferences).toEqual([]);
  });

  it("setPrompt actualiza prompt", () => {
    useImageFormStore.getState().setPrompt("gato astronauta");
    expect(useImageFormStore.getState().prompt).toBe("gato astronauta");
  });

  it("setN clampea entre 1 y 9", () => {
    useImageFormStore.getState().setN(100);
    expect(useImageFormStore.getState().n).toBe(9);
    useImageFormStore.getState().setN(0);
    expect(useImageFormStore.getState().n).toBe(1);
  });

  it("addSubjectRef y removeSubjectRef funcionan", () => {
    useImageFormStore.getState().addSubjectRef({ id: "1", name: "ref1", fileId: 12345 });
    expect(useImageFormStore.getState().subjectReferences).toHaveLength(1);
    useImageFormStore.getState().removeSubjectRef("1");
    expect(useImageFormStore.getState().subjectReferences).toHaveLength(0);
  });

  it("partialize excluye dataUrl de subjectReferences", () => {
    useImageFormStore.getState().addSubjectRef({
      id: "1",
      name: "ref",
      fileId: 999,
      dataUrl: "data:image/png;base64,VERY_LONG_STRING",
    });
    const stored = JSON.parse(localStorage.getItem("minimax.image-form") ?? "{}");
    const refs = stored.state.subjectReferences;
    expect(refs[0].dataUrl).toBeUndefined();
    expect(refs[0].fileId).toBe(999);
    expect(refs[0].name).toBe("ref");
  });

  it("persist round-trip preserva fileId tras refresh", () => {
    useImageFormStore.getState().setPrompt("hello");
    useImageFormStore.getState().addSubjectRef({ id: "x", fileId: 42, name: "img" });
    // Forzar escritura leyendo de nuevo
    const stored = JSON.parse(localStorage.getItem("minimax.image-form") ?? "{}");
    expect(stored.state.prompt).toBe("hello");
    expect(stored.state.subjectReferences[0].fileId).toBe(42);
  });
});