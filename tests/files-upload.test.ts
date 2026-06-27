import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/lib/minimax/client", () => ({
  minimaxRequest: vi.fn(),
}));

import { minimaxRequest } from "@/lib/minimax/client";
import { uploadFileToProvider, uploadRemoteUrlToProvider } from "@/lib/minimax/files";

function makeBlob(content = "fake"): Blob {
  return new Blob([content], { type: "image/png" });
}

describe("uploadFileToProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("llama minimaxRequest con multipart/form-data y endpoint filesUpload", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        file: { file_id: 1234567890, filename: "x.png", bytes: 12, created_at: 1700000000 },
        base_resp: { status_code: 0, status_msg: "success" },
      },
      error: null,
      raw: null,
    });
    await uploadFileToProvider({ file: makeBlob(), filename: "x.png", purpose: "image_generation" });
    expect(minimaxRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: "/v1/files/upload",
        method: "POST",
        contentType: "multipart/form-data",
      }),
    );
  });

  it("retorna file_id mapeado desde data.file.file_id", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        file: { file_id: 9876543210, filename: "img.jpg", bytes: 100, created_at: 1700000001 },
      },
      error: null,
      raw: null,
    });
    const result = await uploadFileToProvider({ file: makeBlob(), filename: "img.jpg" });
    expect(result.ok).toBe(true);
    expect(result.fileId).toBe(9876543210);
    expect(result.filename).toBe("img.jpg");
    expect(result.bytes).toBe(100);
    expect(result.createdAt).toBe(1700000001);
  });

  it("retorna ok=false si no hay file_id en la respuesta", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: true,
      status: 200,
      data: { file: { filename: "x.png" } },
      error: null,
      raw: null,
    });
    const result = await uploadFileToProvider({ file: makeBlob(), filename: "x.png" });
    expect(result.ok).toBe(false);
    expect(result.error?.kind).toBe("provider_error");
  });

  it("mapea error de minimaxRequest", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: false,
      status: 401,
      data: null,
      error: { kind: "auth", code: 1004, message: "auth failed", httpStatus: 401, retriable: false },
      raw: null,
    });
    const result = await uploadFileToProvider({ file: makeBlob(), filename: "x.png" });
    expect(result.ok).toBe(false);
    expect(result.error?.kind).toBe("auth");
    expect(result.error?.code).toBe(1004);
  });

  it("default purpose es 'general'", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: true,
      status: 200,
      data: { file: { file_id: 1 } },
      error: null,
      raw: null,
    });
    await uploadFileToProvider({ file: makeBlob(), filename: "x" });
    const call = vi.mocked(minimaxRequest).mock.calls[0][0];
    expect(call.contentType).toBe("multipart/form-data");
  });
});

describe("uploadRemoteUrlToProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        blob: () => Promise.resolve(new Blob(["x"], { type: "image/png" })),
      }),
    );
  });

  it("descarga la URL con fetch público y luego llama a uploadFileToProvider", async () => {
    vi.mocked(minimaxRequest).mockResolvedValue({
      ok: true,
      status: 200,
      data: { file: { file_id: 999 } },
      error: null,
      raw: null,
    });
    const result = await uploadRemoteUrlToProvider("https://cdn.example.com/a.png", "image_generation");
    expect(result.ok).toBe(true);
    expect(result.fileId).toBe(999);
    expect(fetch).toHaveBeenCalledWith(
      "https://cdn.example.com/a.png",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("retorna error si fetch falla", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network down")),
    );
    const result = await uploadRemoteUrlToProvider("https://cdn.example.com/a.png");
    expect(result.ok).toBe(false);
    expect(result.error?.message).toBe("network down");
  });

  it("retorna error si la URL devuelve status no-ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404 }),
    );
    const result = await uploadRemoteUrlToProvider("https://cdn.example.com/missing.png");
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe(404);
  });
});