"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { PLAN_CATALOG, type PlanId } from "@/lib/minimax/plans";
import { Badge } from "@/components/ui/badge";

interface PlanMatrixProps {
  currentPlan: PlanId;
}

const ROWS: Array<{ key: keyof (typeof PLAN_CATALOG)["max"]; label: string }> = [
  { key: "dailyVideoQuota", label: "Videos por día" },
  { key: "videoResolution", label: "Resoluciones" },
  { key: "videoDurations", label: "Duraciones" },
  { key: "imageToImage", label: "Image-to-image" },
  { key: "videoImageToVideo", label: "Image-to-video" },
  { key: "videoFirstLastFrame", label: "First & Last frame" },
  { key: "videoSubjectReference", label: "Subject reference" },
  { key: "videoAgent", label: "Video Agent templates" },
  { key: "voiceClone", label: "Voice clone" },
  { key: "voiceDesign", label: "Voice design" },
  { key: "musicCover", label: "Music cover" },
  { key: "lyricsGeneration", label: "Lyrics generation" },
  { key: "t2aAsync", label: "T2A async (long-form)" },
];

function renderCell(plan: PlanId, key: keyof (typeof PLAN_CATALOG)["max"]): React.ReactNode {
  const caps = PLAN_CATALOG[plan];
  const v = caps[key];
  if (typeof v === "boolean") {
    return v ? (
      <span className="font-mono text-success">✓</span>
    ) : (
      <span className="font-mono text-muted-foreground">✗</span>
    );
  }
  if (typeof v === "number") {
    return v === 0 ? (
      <span className="font-mono text-muted-foreground">—</span>
    ) : (
      <Badge variant="success">{v}</Badge>
    );
  }
  if (Array.isArray(v)) {
    return v.length === 0 ? (
      <span className="font-mono text-muted-foreground">—</span>
    ) : (
      <span className="font-mono text-xs">{v.join(", ")}</span>
    );
  }
  return <span className="font-mono">—</span>;
}

/**
 * Tabla comparativa de planes estilo pricing page.
 * La columna del plan activo se resalta con ring y fondo.
 */
export function PlanMatrix({ currentPlan }: Readonly<PlanMatrixProps>) {
  const planIds: PlanId[] = ["plus", "max", "ultra"];

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted/50">
            <th className="px-3 py-2 text-left font-medium text-muted-foreground">Feature</th>
            {planIds.map((p) => (
              <th
                key={p}
                className={cn(
                  "px-3 py-2 text-left font-medium",
                  p === currentPlan && "bg-primary/5 text-primary",
                )}
              >
                {PLAN_CATALOG[p].label}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  {PLAN_CATALOG[p].price}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.key} className="border-t border-border">
              <td className="px-3 py-2 text-xs text-muted-foreground">{row.label}</td>
              {planIds.map((p) => (
                <td
                  key={p}
                  className={cn(
                    "px-3 py-2",
                    p === currentPlan && "bg-primary/5",
                  )}
                >
                  {renderCell(p, row.key)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}