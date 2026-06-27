import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { PlanSelector } from "@/components/plan/plan-selector";
import { PlanMatrix } from "@/components/plan/plan-matrix";
import { QuotaBars } from "@/components/plan/quota-bars";
import { getPlanCapabilities, PLAN_IDS, type PlanId } from "@/lib/minimax/plans";
import { getVideoQuotaUsage } from "@/lib/usage/quota-server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function flagTone(mode: string): "success" | "warning" | "muted" {
  if (mode === "true") return "success";
  if (mode === "probe_required") return "warning";
  return "muted";
}

export default async function SettingsPage() {
  const keyConfigured = hasApiKey();
  const masked = maskApiKey();
  const storage = storageRoot();

  const latestPlan = await prisma.userPlan.findFirst({
    orderBy: { detectedAt: "desc" },
  });
  const planId: PlanId =
    latestPlan && (PLAN_IDS as readonly string[]).includes(latestPlan.plan)
      ? (latestPlan.plan as PlanId)
      : "unknown";
  // Importante: pasar `planId` para que las capabilities reflejen el plan
  // (ej. video deshabilitado en Plus, voice clone habilitado en Plus/Max/Ultra).
  const features = getDefaultCapabilities(planId);
  const plan = getPlanCapabilities(planId);
  const videoQuota = await getVideoQuotaUsage(planId);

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
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Plan activo
            </CardTitle>
            <CardDescription>
              Define qué capacidades están disponibles. Plus/Max/Ultra según tu suscripción.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <PlanSelector />
            <Separator />
            <div className="space-y-1 text-sm">
              <p className="text-muted-foreground">{plan.notes}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-muted-foreground" />
              Cuotas en vivo
            </CardTitle>
            <CardDescription>Uso diario local (referencial)</CardDescription>
          </CardHeader>
          <CardContent>
            <QuotaBars video={videoQuota} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Plan matrix</CardTitle>
          <CardDescription>
            Comparativa de los 3 planes. Tu plan actual está resaltado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PlanMatrix currentPlan={planId} />
        </CardContent>
      </Card>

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
              Features sensibles al plan
            </CardTitle>
            <CardDescription>
              Solo las capabilities que pueden cambiar según tu plan ({plan.label}) o
              variables de entorno. El resto (text, image, speech, music) están siempre
              habilitadas en cualquier plan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(() => {
              // Solo mostrar las 3 features que pueden cambiar.
              const sensitive = (["video", "voiceClone", "voiceDesign"] as const)
                .map((k) => ({ key: k, cfg: features[k] }))
                .filter((x) => x.cfg !== undefined);
              if (sensitive.length === 0) {
                return (
                  <p className="text-sm text-muted-foreground">
                    No hay features sensibles en esta configuración.
                  </p>
                );
              }
              return (
                <ul className="space-y-2">
                  {sensitive.map(({ key, cfg }) => {
                    const reason = cfg.reason;
                    const tone = flagTone(cfg.enabled);
                    return (
                      <li
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-xs">{key}</span>
                          {reason === "plan_blocked" && (
                            <Badge variant="muted" className="text-[10px]">
                              plan_blocked
                            </Badge>
                          )}
                          {reason === "probe_required" && (
                            <Badge variant="info" className="text-[10px]">
                              probe_required
                            </Badge>
                          )}
                          {reason === "available" && (
                            <Badge variant="success" className="text-[10px]">
                              available
                            </Badge>
                          )}
                        </div>
                        <Badge variant={tone}>{cfg.enabled}</Badge>
                      </li>
                    );
                  })}
                </ul>
              );
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Capacidades operativas
            </CardTitle>
            <CardDescription>
              Resumen funcional según plan: {plan.label}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {plan.imageToImage ? (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                <span>Generación de imágenes (t2i + i2i): habilitada.</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  Generación de imágenes: deshabilitada.
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>TTS (síncrono + async): habilitada.</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>Música (t2m + cover + lyrics): habilitada.</span>
            </div>
            <div className="flex items-center gap-2">
              {plan.dailyVideoQuota > 0 ? (
                <KeyRound className="h-3.5 w-3.5 text-warning" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>
                Video:{" "}
                {plan.dailyVideoQuota > 0
                  ? `${plan.dailyVideoQuota} generaciones/día (${plan.label}).`
                  : "no incluido en tu plan."}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {plan.voiceClone ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>
                Voice clone: {plan.voiceClone ? "habilitada." : "deshabilitada en tu plan."}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {plan.voiceDesign ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>
                Voice design: {plan.voiceDesign ? "habilitada." : "deshabilitada en tu plan."}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}