import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { hasApiKey, maskApiKey } from "@/lib/env";
import { getDefaultCapabilities } from "@/lib/minimax/capabilities";
import { storageRoot } from "@/lib/storage/local-files";

export const dynamic = "force-dynamic";

function flagTone(mode: string): "success" | "warning" | "muted" {
  if (mode === "true") return "success";
  if (mode === "probe_required") return "warning";
  return "muted";
}

export default function SettingsPage() {
  const keyConfigured = hasApiKey();
  const masked = maskApiKey();
  const features = getDefaultCapabilities();
  const storage = storageRoot();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configuración local. La API key nunca se muestra completa.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>API key</CardTitle>
            <CardDescription>Estado de configuración</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {keyConfigured ? (
              <>
                <Badge tone="success">Configurada</Badge>
                <p className="font-mono text-xs">{masked}</p>
                <p className="text-xs text-muted-foreground">
                  Para cambiarla, edita <code className="font-mono">.env.local</code> y reinicia el
                  servidor.
                </p>
              </>
            ) : (
              <>
                <Badge tone="danger">Sin configurar</Badge>
                <p className="text-xs text-muted-foreground">
                  Añade <code className="font-mono">MINIMAX_API_KEY</code> a{" "}
                  <code className="font-mono">.env.local</code> y reinicia.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage</CardTitle>
            <CardDescription>Ruta local de outputs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-mono text-xs">{storage}</p>
            <ul className="ml-4 list-disc text-xs text-muted-foreground">
              <li>images</li>
              <li>videos</li>
              <li>audio</li>
              <li>music</li>
              <li>uploads</li>
              <li>tmp</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Feature flags</CardTitle>
            <CardDescription>Estado declarado</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {Object.entries(features).map(([k, v]) => (
                <li key={k} className="flex items-center justify-between">
                  <span>{k}</span>
                  <Badge tone={flagTone(v.enabled)}>{v.enabled}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Capacidades operativas</CardTitle>
            <CardDescription>Lo que se ejecutará según flags</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p>· Generación de imágenes: habilitada.</p>
            <p>· TTS: habilitada.</p>
            <p>· Música: habilitada.</p>
            <p>· Video: requiere probe y confirmación.</p>
            <p>· Voice clone / design: deshabilitadas por defecto.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
