import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Settings,
  Key,
  Database,
  Flag,
  Sparkles,
  KeyRound,
  FolderTree,
  CheckCircle2,
  XCircle,
} from "lucide-react";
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
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Configuración local. La API key nunca se muestra completa.
        </p>
      </header>

      <Separator />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-4 w-4 text-muted-foreground" />
              API key
            </CardTitle>
            <CardDescription>Estado de configuración</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {keyConfigured ? (
              <>
                <Alert variant="success">
                  <CheckCircle2 />
                  <AlertTitle>Configurada</AlertTitle>
                  <AlertDescription className="break-all font-mono text-xs">
                    {masked}
                  </AlertDescription>
                </Alert>
                <p className="text-xs text-muted-foreground">
                  Para cambiarla, edita{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                    .env.local
                  </code>{" "}
                  y reinicia el servidor.
                </p>
              </>
            ) : (
              <Alert variant="destructive">
                <XCircle />
                <AlertTitle>Sin configurar</AlertTitle>
                <AlertDescription>
                  Añade{" "}
                  <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs">
                    MINIMAX_API_KEY
                  </code>{" "}
                  a{" "}
                  <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs">
                    .env.local
                  </code>{" "}
                  y reinicia.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-muted-foreground" />
              Storage
            </CardTitle>
            <CardDescription>Ruta local de outputs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-2 rounded-md bg-muted p-3">
              <FolderTree className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <code className="break-all font-mono text-xs">{storage}</code>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <Badge variant="muted">images</Badge>
              <Badge variant="muted">videos</Badge>
              <Badge variant="muted">audio</Badge>
              <Badge variant="muted">music</Badge>
              <Badge variant="muted">uploads</Badge>
              <Badge variant="muted">tmp</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-muted-foreground" />
              Feature flags
            </CardTitle>
            <CardDescription>Estado declarado</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {Object.entries(features).map(([k, v]) => (
                <li
                  key={k}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span className="font-mono text-xs">{k}</span>
                  <Badge variant={flagTone(v.enabled)}>{v.enabled}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Capacidades operativas
            </CardTitle>
            <CardDescription>Lo que se ejecutará según flags</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>Generación de imágenes: habilitada.</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>TTS: habilitada.</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>Música: habilitada.</span>
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-warning" />
              <span>Video: requiere probe y confirmación.</span>
            </div>
            <div className="flex items-center gap-2">
              <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">
                Voice clone / design: deshabilitadas por defecto.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}