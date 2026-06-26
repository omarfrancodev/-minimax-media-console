import { describe, it, expect } from "vitest";
import { validateVoiceId } from "@/lib/minimax/voice-validation";

describe("validateVoiceId", () => {
  it("acepta IDs válidos", () => {
    expect(validateVoiceId("MiniMax001").ok).toBe(true);
    expect(validateVoiceId("my_voice-1").ok).toBe(true);
    expect(validateVoiceId("VoiceABC123").ok).toBe(true);
    expect(validateVoiceId("a-b-c-d-e").ok).toBe(true);
  });

  it("rechaza vacío o undefined", () => {
    expect(validateVoiceId("").ok).toBe(false);
    expect(validateVoiceId("").error).toBe("too_short");
  });

  it("rechaza longitud menor a 8", () => {
    expect(validateVoiceId("short").ok).toBe(false);
    expect(validateVoiceId("short").error).toBe("too_short");
    expect(validateVoiceId("abc").ok).toBe(false);
  });

  it("rechaza longitud mayor a 256", () => {
    const long = "a" + "x".repeat(256);
    expect(validateVoiceId(long).ok).toBe(false);
    expect(validateVoiceId(long).error).toBe("too_long");
  });

  it("rechaza si no empieza con letra", () => {
    expect(validateVoiceId("1abc").ok).toBe(false);
    expect(validateVoiceId("1abc").error).toBe("must_start_with_letter");
    expect(validateVoiceId("-abc").ok).toBe(false);
    expect(validateVoiceId("-abc").error).toBe("must_start_with_letter");
    expect(validateVoiceId("_abc").ok).toBe(false);
    expect(validateVoiceId("_abc").error).toBe("must_start_with_letter");
  });

  it("rechaza caracteres no permitidos", () => {
    expect(validateVoiceId("café_voz").ok).toBe(false);
    expect(validateVoiceId("café_voz").error).toBe("invalid_characters");
    expect(validateVoiceId("voice name").ok).toBe(false);
    expect(validateVoiceId("voice.name").ok).toBe(false);
    expect(validateVoiceId("voice/name").ok).toBe(false);
  });

  it("rechaza si termina en - o _", () => {
    expect(validateVoiceId("myvoice-").ok).toBe(false);
    expect(validateVoiceId("myvoice-").error).toBe("ends_with_separator");
    expect(validateVoiceId("myvoice_").ok).toBe(false);
    expect(validateVoiceId("myvoice_").error).toBe("ends_with_separator");
  });

  it("rechaza duplicados", () => {
    expect(validateVoiceId("my_voice_1", ["other_voice", "my_voice_1"]).ok).toBe(false);
    expect(validateVoiceId("my_voice_1", ["other_voice", "my_voice_1"]).error).toBe("duplicate");
  });

  it("acepta si no está en la lista de duplicados", () => {
    expect(validateVoiceId("new_voice", ["other_voice"]).ok).toBe(true);
  });

  it("acepta límite exacto de longitud 8", () => {
    expect(validateVoiceId("12345678").error).toBe("must_start_with_letter");
    expect(validateVoiceId("a1234567").ok).toBe(true);
  });

  it("rechaza límite exacto de longitud 257", () => {
    const id257 = "a" + "x".repeat(256);
    expect(validateVoiceId(id257).ok).toBe(false);
    expect(validateVoiceId(id257).error).toBe("too_long");
  });
});