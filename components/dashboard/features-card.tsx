import { getDefaultCapabilities, type FeatureConfig } from "@/lib/minimax/capabilities";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const LABELS: Record<string, string> = {
  text: "Texto / Refiner",
  promptRefiner: "Refinador de prompts",
  image: "Imagen",
  speech: "Speech / TTS",
  music: "Música",
  video: "Video",
  voiceClone: "Voice Clone",
  voiceDesign: "Voice Design",
};

function normalizeMode(mode: FeatureConfig["enabled"]): string {
  if (typeof mode === "boolean") return mode ? "true" : "false";
  return String(mode);
}

function modeLabel(mode: FeatureConfig["enabled"]): {
  text: string;
  variant: "success" | "muted" | "warning";
} {
  const v = normalizeMode(mode);
  if (v === "true") return { text: "Disponible", variant: "success" };
  if (v === "probe_required") return { text: "Requiere probe", variant: "warning" };
  return { text: "Deshabilitado", variant: "muted" };
}

export function FeaturesCard() {
  const features = getDefaultCapabilities();
  const entries = Object.entries(features);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Features</CardTitle>
        <CardDescription>Estado declarado de cada capacidad</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {entries.map(([key, cfg]) => {
            const m = modeLabel(cfg.enabled);
            return (
              <li
                key={key}
                className="flex items-center justify-between rounded-md border border-border p-2 text-sm"
              >
                <span>{LABELS[key] ?? key}</span>
                <Badge variant={m.variant}>{m.text}</Badge>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
