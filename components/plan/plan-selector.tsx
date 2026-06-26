"use client";

import * as React from "react";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useCapabilities } from "@/hooks/use-capabilities";

const PLAN_OPTIONS = [
  { value: "plus", label: "Plus — $20/mes" },
  { value: "max", label: "Max — $50/mes" },
  { value: "ultra", label: "Ultra — $120/mes" },
] as const;

/**
 * Selector de plan con persistencia inmediata vía PUT /api/minimax/plan.
 * Tras guardar, dispara refresh del hook `useCapabilities` para que toda la
 * UI consuma el plan actualizado.
 */
export function PlanSelector() {
  const { data, refresh, isLoading } = useCapabilities();
  const [value, setValue] = React.useState<string>(data?.plan.plan ?? "unknown");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.plan.plan) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(data.plan.plan);
    }
  }, [data?.plan.plan]);

  async function handleChange(next: string) {
    if (next === value || next === "unknown") return;
    setValue(next);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/minimax/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: next }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message ?? "Error al guardar plan");
      } else {
        await refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="plan-select">Plan activo</Label>
      <Select
        id="plan-select"
        value={value}
        disabled={isLoading || saving}
        onChange={(e) => handleChange(e.target.value)}
      >
        <option value="unknown">Sin configurar</option>
        {PLAN_OPTIONS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </Select>
      {saving && <p className="text-xs text-muted-foreground">Guardando…</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {data?.planSource && (
        <p className="text-xs text-muted-foreground">
          Fuente: <span className="font-mono">{data.planSource}</span>
        </p>
      )}
    </div>
  );
}