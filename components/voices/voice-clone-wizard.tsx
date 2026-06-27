"use client";

import * as React from "react";
import { Mic, Upload, ChevronRight, ChevronLeft, Loader2, CheckCircle2, AlertCircle, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { validateVoiceId } from "@/lib/minimax/voice-validation";

interface VoiceCloneWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const MODELS = [
  "speech-2.8-hd",
  "speech-2.8-turbo",
  "speech-2.6-hd",
  "speech-2.6-turbo",
  "speech-02-hd",
  "speech-02-turbo",
] as const;

const LANGUAGES = [
  "auto",
  "Spanish",
  "English",
  "Chinese",
  "Japanese",
  "Korean",
  "French",
  "German",
  "Portuguese",
  "Russian",
  "Italian",
] as const;

type Step = 1 | 2 | 3;

interface FileMeta {
  file: File;
  durationSec?: number;
  sizeMb: number;
}

interface CloneSuccess {
  voiceId: string;
  model: string;
  previewUrl?: string;
}

/**
 * Wizard de 3 pasos para clonar una voz:
 *   1. Upload de audio sample (mp3/m4a/wav, 10s-5min, ≤20MB).
 *   2. Configuración (voiceId, modelo, languageBoost, preview text).
 *   3. Preview del audio resultante.
 */
export function VoiceCloneWizard({
  open,
  onOpenChange,
  onSuccess,
}: Readonly<VoiceCloneWizardProps>) {
  const [step, setStep] = React.useState<Step>(1);
  const [file, setFile] = React.useState<FileMeta | null>(null);
  const [voiceId, setVoiceId] = React.useState("");
  const [model, setModel] = React.useState<string>(MODELS[0]);
  const [languageBoost, setLanguageBoost] = React.useState<string>("auto");
  const [previewText, setPreviewText] = React.useState(
    "Hola, esto es una prueba de la voz clonada.",
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<CloneSuccess | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const voiceIdValidation = React.useMemo(
    () => validateVoiceId(voiceId),
    [voiceId],
  );

  function reset() {
    setStep(1);
    setFile(null);
    setVoiceId("");
    setModel(MODELS[0]);
    setLanguageBoost("auto");
    setPreviewText("Hola, esto es una prueba de la voz clonada.");
    setSubmitting(false);
    setError(null);
    setSuccess(null);
  }

  function close() {
    onOpenChange(false);
    setTimeout(reset, 200);
  }

  function handleFile(files: FileList | null) {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (!/audio\//.test(f.type) && !/\.(mp3|m4a|wav)$/i.test(f.name)) {
      setError("Solo se aceptan archivos mp3, m4a o wav");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      setError("El audio supera el límite de 20MB");
      return;
    }
    setError(null);
    setFile({
      file: f,
      sizeMb: f.size / (1024 * 1024),
    });
  }

  async function handleSubmit() {
    if (!file) return;
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file.file);
      fd.append("voiceId", voiceId);
      fd.append("model", model);
      fd.append("languageBoost", languageBoost);
      if (previewText.trim().length > 0) {
        fd.append("text", previewText);
      }
      const res = await fetch("/api/minimax/speech/voice/clone", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error?.message ?? "Error al clonar la voz");
        return;
      }
      setSuccess({
        voiceId: data.data.voiceId,
        model: data.data.model,
        previewUrl: data.data.demoAudio
          ? `data:audio/mpeg;base64,${data.data.demoAudio}`
          : undefined,
      });
      setStep(3);
      onSuccess?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
    } finally {
      setSubmitting(false);
    }
  }

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Wizard de clonar voz"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border border-border bg-background shadow-xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold">Clonar voz</h2>
          </div>
          <div className="flex items-center gap-2">
            <StepIndicator step={step} />
            <Button variant="ghost" size="sm" onClick={close}>
              Cancelar
            </Button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {step === 1 && <Step1Upload file={file} dragOver={dragOver} setDragOver={setDragOver} fileInputRef={fileInputRef} handleFile={handleFile} />}
          {step === 2 && (
            <Step2Config
              voiceId={voiceId}
              setVoiceId={setVoiceId}
              voiceIdValidation={voiceIdValidation}
              model={model}
              setModel={setModel}
              languageBoost={languageBoost}
              setLanguageBoost={setLanguageBoost}
              previewText={previewText}
              setPreviewText={setPreviewText}
            />
          )}
          {step === 3 && <Step3Preview success={success} voiceId={voiceId} />}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between border-t border-border p-4">
          <Button
            variant="outline"
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
            disabled={step === 1 || submitting}
          >
            <ChevronLeft />
            Atrás
          </Button>
          {step < 3 ? (
            <Button
              onClick={() => {
                if (step === 2) {
                  handleSubmit();
                } else {
                  setStep((s) => (s + 1) as Step);
                }
              }}
              disabled={
                (step === 1 && !file) ||
                (step === 2 && (!voiceIdValidation.ok || !file)) ||
                submitting
              }
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Clonando…
                </>
              ) : step === 2 ? (
                <>
                  <Mic />
                  Clonar voz
                </>
              ) : (
                <>
                  Continuar
                  <ChevronRight />
                </>
              )}
            </Button>
          ) : (
            <Button onClick={close}>
              <CheckCircle2 />
              Listo
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}

function StepIndicator({ step }: { step: Step }) {
  const steps: Step[] = [1, 2, 3];
  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          <span
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
              s === step
                ? "bg-primary text-primary-foreground"
                : s < step
                  ? "bg-primary/20 text-primary"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {s < step ? <CheckCircle2 className="h-3 w-3" /> : s}
          </span>
          {i < steps.length - 1 && <span className="text-muted-foreground">→</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

interface Step1Props {
  file: FileMeta | null;
  dragOver: boolean;
  setDragOver: (b: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFile: (files: FileList | null) => void;
}

function Step1Upload({ file, dragOver, setDragOver, fileInputRef, handleFile }: Step1Props) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium">1. Sube tu muestra de voz</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Audio de 10 segundos a 5 minutos, formato mp3, m4a o wav. Tamaño máximo 20MB.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-md border-2 border-dashed p-8 text-center transition-colors",
          dragOver ? "border-primary bg-primary/5" : "border-border bg-muted/30",
        )}
      >
        <Upload className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="text-sm">Arrastra un archivo aquí</p>
        <p className="my-2 text-xs text-muted-foreground">o</p>
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => fileInputRef.current?.click()}
        >
          Seleccionar archivo
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.m4a,.wav,audio/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files)}
        />
      </div>

      {file && (
        <div className="flex items-center justify-between rounded-md border border-border bg-card p-3">
          <div className="flex items-center gap-3">
            <Music className="h-5 w-5 text-primary" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{file.file.name}</p>
              <p className="text-xs text-muted-foreground">
                {file.sizeMb.toFixed(2)} MB
              </p>
            </div>
          </div>
          <Badge variant="success">✓ Listo</Badge>
        </div>
      )}
    </div>
  );
}

interface Step2Props {
  voiceId: string;
  setVoiceId: (v: string) => void;
  voiceIdValidation: { ok: boolean; error?: string; message?: string };
  model: string;
  setModel: (m: string) => void;
  languageBoost: string;
  setLanguageBoost: (v: string) => void;
  previewText: string;
  setPreviewText: (v: string) => void;
}

function Step2Config({
  voiceId,
  setVoiceId,
  voiceIdValidation,
  model,
  setModel,
  languageBoost,
  setLanguageBoost,
  previewText,
  setPreviewText,
}: Step2Props) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium">2. Configura tu voz</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Elige un identificador único y el modelo de síntesis.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="vc-voice-id">Voice ID</Label>
        <Input
          id="vc-voice-id"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          placeholder="MiVozClonada01"
          aria-invalid={voiceId.length > 0 && !voiceIdValidation.ok}
        />
        {voiceId.length > 0 && !voiceIdValidation.ok && (
          <p className="text-xs text-destructive">{voiceIdValidation.message}</p>
        )}
        {voiceIdValidation.ok && (
          <p className="text-xs text-success">✓ Voice ID válido</p>
        )}
        <p className="text-xs text-muted-foreground">
          8-256 caracteres, empieza con letra, solo letras/dígitos/-/_, sin terminar en - o _.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="vc-model">Modelo</Label>
          <Select id="vc-model" value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vc-lang">Idioma</Label>
          <Select
            id="vc-lang"
            value={languageBoost}
            onChange={(e) => setLanguageBoost(e.target.value)}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label htmlFor="vc-preview">Texto de preview (opcional)</Label>
        <Textarea
          id="vc-preview"
          value={previewText}
          onChange={(e) => setPreviewText(e.target.value)}
          rows={3}
          placeholder="Texto que se sintetizará con la voz clonada para confirmar que suena bien."
        />
        <p className="text-xs text-muted-foreground">
          Hasta 1000 caracteres. Se cobra aparte según pricing T2A.
        </p>
      </div>
    </div>
  );
}

function Step3Preview({
  success,
  voiceId,
}: {
  success: CloneSuccess | null;
  voiceId: string;
}) {
  if (!success) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
        <div className="rounded-full bg-success/20 p-3">
          <CheckCircle2 className="h-8 w-8 text-success" />
        </div>
        <h3 className="text-lg font-semibold">¡Voz clonada!</h3>
        <p className="text-sm text-muted-foreground">
          La voz{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            {voiceId}
          </code>{" "}
          está lista para usar en TTS.
        </p>
      </div>

      <div className="space-y-2 rounded-md border border-border bg-card p-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Voice ID</span>
          <code className="font-mono text-xs">{success.voiceId}</code>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Modelo</span>
          <code className="font-mono text-xs">{success.model}</code>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Expiración</span>
          <Badge variant="muted">168 horas (7 días)</Badge>
        </div>
      </div>

      {success.previewUrl && (
        <div className="space-y-2">
          <Label>Preview de la voz</Label>
          <audio controls className="w-full" src={success.previewUrl}>
            <track kind="captions" />
          </audio>
        </div>
      )}

      <Alert>
        <AlertCircle />
        <AlertTitle>Importante</AlertTitle>
        <AlertDescription className="text-xs">
          Las voces clonadas son temporales: expiran a los 7 días. Para conservarlas
          permanentemente, úsalas dentro de ese período en alguna generación T2A.
        </AlertDescription>
      </Alert>
    </div>
  );
}