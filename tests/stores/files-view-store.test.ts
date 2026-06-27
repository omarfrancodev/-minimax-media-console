// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { useFilesViewStore } from "@/stores/use-files-view-store";

describe("useFilesViewStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useFilesViewStore.getState().reset();
  });

  it("estado inicial es gallery/all/search=''", () => {
    const s = useFilesViewStore.getState();
    expect(s.view).toBe("gallery");
    expect(s.modality).toBe("all");
    expect(s.search).toBe("");
  });

  it("setView cambia la vista", () => {
    useFilesViewStore.getState().setView("table");
    expect(useFilesViewStore.getState().view).toBe("table");
  });

  it("toggleView alterna entre gallery y table", () => {
    useFilesViewStore.getState().toggleView();
    expect(useFilesViewStore.getState().view).toBe("table");
    useFilesViewStore.getState().toggleView();
    expect(useFilesViewStore.getState().view).toBe("gallery");
  });

  it("setModality cambia el filtro", () => {
    useFilesViewStore.getState().setModality("image");
    expect(useFilesViewStore.getState().modality).toBe("image");
  });

  it("setSearch actualiza el término", () => {
    useFilesViewStore.getState().setSearch("gato");
    expect(useFilesViewStore.getState().search).toBe("gato");
  });

  it("reset vuelve a defaults", () => {
    useFilesViewStore.getState().setView("table");
    useFilesViewStore.getState().setModality("video");
    useFilesViewStore.getState().setSearch("test");
    useFilesViewStore.getState().reset();
    const s = useFilesViewStore.getState();
    expect(s.view).toBe("gallery");
    expect(s.modality).toBe("all");
    expect(s.search).toBe("");
  });

  it("persiste view en localStorage", () => {
    useFilesViewStore.getState().setView("table");
    // Zustand persist escribe sincrónicamente en localStorage
    const stored = JSON.parse(localStorage.getItem("minimax.files-view") ?? "{}");
    expect(stored.state.view).toBe("table");
  });
});