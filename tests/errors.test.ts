import { describe, it, expect } from "vitest";
import { classifyErrorCode, buildMiniMaxError } from "@/lib/minimax/errors";

describe("classifyErrorCode", () => {
  it("clasifica 1008 como quota no retriable", () => {
    const cls = classifyErrorCode("1008");
    expect(cls.kind).toBe("quota");
    expect(cls.retriable).toBe(false);
  });

  it("clasifica 1002 como rate_limit retriable", () => {
    const cls = classifyErrorCode("1002");
    expect(cls.kind).toBe("rate_limit");
    expect(cls.retriable).toBe(true);
  });

  it("clasifica 1004 como auth no retriable", () => {
    const cls = classifyErrorCode("1004");
    expect(cls.kind).toBe("auth");
    expect(cls.retriable).toBe(false);
  });

  it("devuelve unknown para código ausente", () => {
    const cls = classifyErrorCode(null);
    expect(cls.kind).toBe("unknown");
  });
});

describe("buildMiniMaxError", () => {
  it("expone providerMessage si existe", () => {
    const err = buildMiniMaxError({
      httpStatus: 401,
      code: "1004",
      providerMessage: "Token not match group",
    });
    expect(err.kind).toBe("auth");
    expect(err.code).toBe("1004");
    expect(err.message).toBe("Token not match group");
  });

  it("usa hint si no hay providerMessage", () => {
    const err = buildMiniMaxError({
      httpStatus: 402,
      code: "1008",
    });
    expect(err.kind).toBe("quota");
    expect(err.message).toContain("Saldo");
  });
});
