# Rediseño UX + features faltantes del provider

**Proyecto:** MiniMax Media Console
**Repositorio:** `minimax-media-console`
**Documento:** especificación de diseño aprobada tras brainstorming
**Fecha:** 2026-06-24
**Estado:** Aprobado para planificación

---

## 1. Resumen ejecutivo

Este PR resuelve cinco problemas identificados durante revisión de la app:

1. La UI no refleja el estilo del template [Admin Dashboard Template for Shadcn UI](https://shadcnuikit.com/dashboard/default) (sidebar agrupada, top bar con command palette, cards consistentes, paleta semántica).
2. El estado de los formularios se pierde al cambiar de ruta (prompt, modelo, parámetros, último output).
3. El visor de archivos es una tabla plana: no permite ver el contenido multimedia, no tiene buscador, no tiene fullscreen, no tiene filtros por modalidad.
4. Las capacidades del provider MiniMax no están completas: faltan `image-to-image` (subject reference), `video` (i2v/fl2v/s2v/agent), `t2a_async` (long-form), `voice_clone`, `voice_design`, `music-cover`, `lyrics_generation`, y `file_management` para alimentar todo lo anterior con archivos subidos.
5. La app no modela el plan de subscripción del usuario (Plus/Max/Ultra), por lo que la capability de video aparece como `probe_required` cuando en realidad es un límite del plan, y el contador diario de videos (3/día en Max, 5/día en Ultra) no se lleva.

Adicionalmente, este PR actualiza la documentación para que las features reales del provider queden reflejadas.

---

## 2. Decisiones acordadas

| # | Decisión | Elección |
|---|----------|----------|
| D1 | Alcance del PR | Las 8 features nuevas + rediseño UX en un solo PR |
| D2 | Persistencia de estado por vista | Zustand con `persist` middleware, un store por vista, storage `localStorage` |
| D3 | Files browser | Híbrido tabla + galería, toggle persistente en localStorage |
| D4 | Reference images en image i2i | Drag&drop + picker desde `/files` (subida dual) |
| D5 | Documentación | Spec nuevo (este) + `docs/06-capabilities-y-planes.md` + `docs/07-features-faltantes.md` |
| D6 | Source del plan | Manual + auto-detect opcional desde `/v1/token_plan/remains` |
| D7 | Contador diario de video | Local: contar `Generation` con `modality='video'` desde `startOfDay()` |
| D8 | Video i2v source images | Files picker + drag&drop, subida al CDN de MiniMax vía `/v1/files/upload` |
| D9 | Storage de voces clonadas | Nueva tabla Prisma `ClonedVoice` |

---

## 3. Arquitectura general

```
Browser (Client Components)
   │
   ├─ Zustand stores (persist)         ← NUEVO: estado por vista
   │   ├─ stores/use-image-form-store.ts
   │   ├─ stores/use-speech-form-store.ts
   │   ├─ stores/use-music-form-store.ts
   │   ├─ stores/use-video-form-store.ts
   │   └─ stores/use-prompts-form-store.ts
   │
   ├─ SWR (datos dinámicos)            ← AMPLIADO
   │   ├─ /api/minimax/capabilities     (incluye plan + quotas)
   │   ├─ /api/minimax/plan             NUEVO
   │   ├─ /api/minimax/voices           NUEVO
   │   ├─ /api/minimax/files?modality=  AMPLIADO con filtros
   │   └─ /api/minimax/video/templates  NUEVO
   │
   └─ shadcn/ui Dialog                  NUEVO lightbox + picker

Route Handlers / BFF (todos runtime="nodejs", dynamic="force-dynamic")
   ├─ /api/minimax/plan                 NUEVO GET/PUT
   ├─ /api/minimax/capabilities         AMPLIADO: computa plan+probes+quotas
   ├─ /api/minimax/files                AMPLIADO: filtros por modality+search+take
   ├─ /api/minimax/files/upload         NUEVO (multipart, reusa minimaxRequest)
   ├─ /api/minimax/image/generate       AMPLIADO: subject_reference + image-01-live
   ├─ /api/minimax/video/tasks          AMPLIADO: sourceKind first_frame/fl2v/s2v
   ├─ /api/minimax/video/agent          NUEVO (templates)
   ├─ /api/minimax/video/templates      NUEVO GET
   ├─ /api/minimax/speech/generate      (existente, sin cambios)
   ├─ /api/minimax/speech/async         NUEVO POST (create long task)
   ├─ /api/minimax/speech/async/[id]    NUEVO GET (poll status)
   ├─ /api/minimax/speech/voice/clone   NUEVO POST (upload + clone)
   ├─ /api/minimax/speech/voice/design  NUEVO POST
   ├─ /api/minimax/speech/voices        NUEVO GET (system + cloned)
   ├─ /api/minimax/speech/voices/[id]   NUEVO DELETE
   ├─ /api/minimax/music/generate       AMPLIADO: is_instrumental + cover
   └─ /api/minimax/music/lyrics         NUEVO POST

lib/minimax/                          AMPLIADO
   ├─ plans.ts                         NUEVO: matriz plan × capability × quota
   ├─ capabilities.ts                  AMPLIADO: integra plan + quota
   ├─ models.ts                        AMPLIADO: image-01-live, I2V-*, music-cover, etc.
   ├─ endpoints.ts                     AMPLIADO: t2aAsync*, voiceClone, voiceDesign, etc.
   ├─ image.ts                         AMPLIADO: subjectReference + width/height + seed
   ├─ video.ts                         AMPLIADO: i2v/fl2v/s2v/agent
   ├─ speech.ts                        AMPLIADO: async + clone + design
   ├─ music.ts                         AMPLIADO: cover + is_instrumental
   ├─ lyrics.ts                        NUEVO
   ├─ voices.ts                        NUEVO
   └─ files.ts                         NUEVO (upload/list/delete)

lib/usage/
   ├─ quota.ts                         NUEVO: getVideoQuotaUsage
   ├─ tracker.ts                       AMPLIADO: campos nuevos
   └─ estimator.ts                     AMPLIADO: pricing cover, async, voice

prisma/schema.prisma
   ├─ UserPlan                         NUEVO
   ├─ ClonedVoice                      NUEVO
   └─ Generation                       AMPLIADO (sourceKind, subjectFileIds, asyncTaskId)
```

**Reglas de capa (siguiendo convención del proyecto):**

| Capa | Responsabilidad |
|------|----------------|
| `app/*/page.tsx` | Solo composición. Lee store, renderiza form + output |
| `app/api/minimax/**` | BFF: validación Zod, normalización, persistencia, nunca expone API key |
| `components/forms/*` | Inputs puros por modalidad (reciben `value`/`onChange`) |
| `components/media/*` | Lightbox, players, swipers |
| `components/files/*` | Browser híbrido, picker, cards |
| `components/voices/*` | Gallery, clone wizard, design form |
| `components/plan/*` | Selector, capabilities matrix, quota widget |
| `components/layout/*` | Sidebar, top bar, footer quota widget |
| `stores/*` | Zustand con `persist`, uno por vista |
| `lib/minimax/*` | Wrappers del provider + planes + capabilities |
| `lib/usage/*` | Cost estimator + quota tracker |
| `lib/storage/*` | Filesystem helpers |

---

## 4. Módulo de planes y quotas (sección clave)

### 4.1 `lib/minimax/plans.ts` (nuevo)

Catálogo de los 3 planes según la documentación oficial del usuario:

```ts
export type PlanId = "plus" | "max" | "ultra" | "unknown";

export interface PlanCapabilities {
  plan: PlanId;
  label: string;
  price: string;
  dailyVideoQuota: number | "unlimited";
  videoResolution: ("512P" | "768P" | "1080P")[];
  videoDurations: (6 | 10)[];
  voiceClone: boolean;
  voiceDesign: boolean;
  imageToImage: boolean;
  videoImageToVideo: boolean;
  videoFirstLastFrame: boolean;
  videoSubjectReference: boolean;
  videoAgent: boolean;
  musicCover: boolean;
  lyricsGeneration: boolean;
  t2aAsync: boolean;
  notes: string;
}

export const PLAN_CATALOG: Record<PlanId, PlanCapabilities>;
```

| Plan | Price | Video/día | Video resolutions | Video durations | Voice clone | Voice design | i2i | i2v | fl2v | s2v | Video agent | Music cover | Lyrics | T2A async |
|------|-------|-----------|-------------------|-----------------|-------------|--------------|------|------|------|------|-------------|-------------|--------|-----------|
| Plus | $20/mo | 0 (✗) | — | — | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |
| Max | $50/mo | 3 | 768P, 1080P | 6, 10 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ultra | $120/mo | 5 | 512P, 768P, 1080P | 6, 10 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| unknown | — | 0 | — | — | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

### 4.2 Tabla `UserPlan` (nueva migración Prisma)

```prisma
model UserPlan {
  id         String   @id @default(cuid())
  plan       String   // "plus" | "max" | "ultra"
  source     String   // "manual" | "auto-detect"
  notes      String?
  detectedAt DateTime @default(now())
}
```

### 4.3 Endpoints

- `GET /api/minimax/plan` → `{ plan: PlanCapabilities, source, detectedAt }`. Si no hay registro, devuelve `unknown`.
- `PUT /api/minimax/plan` body `{ plan: "plus"|"max"|"ultra" }` → crea/actualiza registro con `source="manual"`.

### 4.4 `lib/usage/quota.ts` (nuevo)

```ts
export interface VideoQuotaUsage {
  plan: PlanId;
  dailyQuota: number | "unlimited";
  usedToday: number;       // status in [completed, running, failed]
  remaining: number | "unlimited";
  resetAt: Date;
}
export async function getVideoQuotaUsage(plan: PlanId): Promise<VideoQuotaUsage>;
```

Implementación: `prisma.generation.count({ where: { modality: 'video', status: { in: ['completed','running','failed'] }, createdAt: { gte: startOfDayLocal() } } })`. `startOfDayLocal()` retorna `new Date()` con horas/minutos/segundos en cero en la zona horaria del proceso.

### 4.5 `lib/minimax/capabilities.ts` (ampliado)

`getEffectiveCapabilities()` ahora combina `PLAN_CATALOG[plan]` + `getDefaultCapabilities()` + último `CapabilityCheck` + `getVideoQuotaUsage()`. Devuelve `CapabilitiesSnapshot` con:

```ts
{
  plan: PlanCapabilities,
  features: Record<string, FeatureConfig>,
  probes: CapabilityProbe[],
  quotas: { video: VideoQuotaUsage }
}
```

`canExecuteFeature(feature, probe, plan?, quota?)`:
- Si plan no permite la feature → `{ ok: false, reason: "plan_blocked" }`.
- Si quota agotada → `{ ok: false, reason: "quota_exhausted" }`.
- Si feature está `probe_required` y probe != `available` → `{ ok: false, reason: "probe_missing" }`.
- Si probe.status === `blocked` → `{ ok: false, reason: "blocked" }`.

### 4.6 UI

- **Settings** → nuevo card "Plan & Capabilities": dropdown para elegir plan, tabla comparativa de los 3 planes, barras de quota usage.
- **Sidebar** → badge persistente con plan activo + quota usage (ej: `Max · 2/3 videos`).
- **Capabilities unificadas** → `useCapabilities()` ahora expone `plan`, `quotas`, `isVideoQuotaExhausted`, `canExecute(featureId)`.

---

## 5. Features nuevas por modalidad

### 5.1 Image i2i (`/image`)

**Endpoint `POST /api/minimax/image/generate`** ampliado:

```ts
imageGenerateRequestSchema = z.object({
  prompt: z.string().min(1).max(1500),
  model: z.enum(["image-01", "image-01-live"]).default("image-01"),
  aspectRatio: z.enum(["1:1","16:9","9:16","4:3","3:4","21:9","3:2","2:3"]).optional(),
  width: z.number().int().min(512).max(2048).optional(),
  height: z.number().int().min(512).max(2048).optional(),
  n: z.number().int().min(1).max(9).default(1),
  responseFormat: z.enum(["url", "b64_json"]).default("url"),
  usePromptOptimizer: z.boolean().default(false),
  refinedPrompt: z.string().optional(),
  subjectReferences: z.array(z.object({
    type: z.literal("character"),
    imageFileId: z.number().int().optional(),  // si fue subido a /v1/files
    imageUrl: z.string().url().optional(),      // si es data URL o CDN
    dataUrl: z.string().optional(),            // client-side temp preview
  })).max(3).optional(),
  seed: z.number().int().optional(),
})
```

**Flujo del BFF:**
1. Validar Zod.
2. Si algún subject reference tiene `dataUrl` (no fileId), llamar internamente a `uploadRemoteToStorage()` para guardarlo local, luego subirlo a MiniMax vía `/v1/files/upload` para obtener `file_id`. Persistir en `Generation.subjectFileIds`.
3. Si el plan no permite `imageToImage` → 403 con `reason: "plan_blocked"`.
4. Llamar `generateImage()` con `subject_reference` mapeado al shape del OpenAPI.
5. Si OK → descargar outputs (igual que hoy), guardar `Generation`.

**UI (`/image/page.tsx`):**
- Sección nueva "Subject references (opcional)" con drop zone + botón "Elegir desde mis archivos".
- Cada ref renderiza miniatura con botón eliminar.
- Toggle "Custom size" que muestra inputs width/height.
- Input opcional `seed` en collapsed section.

### 5.2 Video multi-tarea (`/video`)

`/video/page.tsx` se reorganiza con tabs por `sourceKind`:

| Tab | Modelos disponibles | Campos extra |
|-----|---------------------|--------------|
| Text-to-video | `MiniMax-Hailuo-2.3`, `2.3-Fast`, `02`, `T2V-01-Director`, `T2V-01` | — |
| Image-to-video (i2v) | + `I2V-01`, `I2V-01-live`, `I2V-01-Director` | `firstFrameFileId` (drag/picker) |
| First & Last frame (fl2v) | mismos | `firstFrameFileId` + `lastFrameFileId` |
| Subject reference (s2v) | `MiniMax-Hailuo-2.3`, `02`, `T2V-01-Director` | `subjectReferences[]` (max 4) |
| Video Agent (templates) | sin modelo | `templateId` (de `GET /api/minimax/video/templates`) + `mediaFileIds` |

**Endpoint `POST /api/minimax/video/tasks`** ampliado:

```ts
videoCreateRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  model: z.string().min(1),
  duration: z.union([6, 10]).default(6),
  resolution: z.enum(["512P","720P","768P","1080P"]).default("768P"),
  confirmConsumption: z.literal(true),
  refinedPrompt: z.string().optional(),
  sourceKind: z.enum(["text","first_frame","first_last_frame","subject_reference"]).default("text"),
  firstFrameFileId: z.number().int().optional(),
  lastFrameFileId: z.number().int().optional(),
  subjectReferences: z.array(z.object({
    type: z.string(),
    imageFileId: z.number().int(),
  })).max(4).optional(),
  promptOptimizer: z.boolean().default(true),
  fastPretreatment: z.boolean().default(false),
})
```

**Endpoint `POST /api/minimax/video/agent`** (nuevo):

```ts
videoAgentCreateRequestSchema = z.object({
  templateId: z.string().min(1),
  mediaFileIds: z.array(z.number().int()).min(1),
  textInputs: z.record(z.string()).optional(),
  confirmConsumption: z.literal(true),
})
```

**Endpoint `GET /api/minimax/video/templates`** (nuevo): cachea la lista hardcoded de templates del OpenAPI overview con TTL 1h en memoria.

**Polling y descarga:** se reusa `useVideoTask` y `/api/minimax/video/tasks/[id]/download` (existente).

### 5.3 Speech multi-flujo (`/speech`)

Tabs:

| Tab | Endpoint interno | Notas |
|-----|------------------|-------|
| Síncrono | `POST /api/minimax/speech/generate` | Existente, sin cambios |
| Async long TTS | `POST /api/minimax/speech/async`, `GET /api/minimax/speech/async/[id]` | Hasta 1M chars, subtitles opcionales |
| Voice clone wizard | `POST /api/minimax/speech/voice/clone` | 3 pasos: upload, prompt opcional, preview |
| Voice design | `POST /api/minimax/speech/voice/design` | prompt → voice_id + trial_audio |

**Validación de `voice_id` (regla del OpenAPI):** longitud 8-256, empieza con letra, solo `[a-zA-Z0-9_-]`, no termina en `-`/`_`, no duplicado.

**Tabla `ClonedVoice` (nueva):**

```prisma
model ClonedVoice {
  id               String   @id @default(cuid())
  voiceId          String   @unique
  kind             String   // "clone" | "design"
  model            String
  status           String   // "active" | "expired" | "deleted"
  sourceFileId     Int?
  previewFileId    Int?
  previewLocalPath String?
  expiresAt        DateTime  // createdAt + 168h
  createdAt        DateTime @default(now())
  
  @@index([status, expiresAt])
}
```

**Lifecycle:**
- Al crear `ClonedVoice`, `expiresAt = createdAt + 7 días`.
- Al cargar `/speech` o `/files`, hook `useVoices` filtra: marca como `expired` las que `expiresAt < now`, no las devuelve al cliente.
- `DELETE /api/minimax/speech/voices/[voiceId]` → marca `status="deleted"`, llama `DELETE /v1/voice_clone` o `/v1/voice_design` según `kind`.

**Endpoint `GET /api/minimax/speech/voices`:**
```ts
{ system: SystemVoice[], cloned: ClonedVoice[] }
```
`SystemVoice[]` proviene de hardcoded list (seed de los IDs más comunes, 50 voces iniciales, suficientes para MVP; se complementa con `GET /v1/voice/clone/list` si existe o se documenta como mejora futura).

### 5.4 Music cover + Lyrics (`/music`)

**Tab "Cover"** usa `model="music-cover"` o `"music-cover-free"`:

```ts
musicGenerateRequestSchema (extendido):
{
  prompt: string (10-300 chars para cover),
  lyrics?: string (10-1000 chars, opcional si se omite se hace ASR),
  model: "music-2.6" | "music-cover" | "music-2.6-free" | "music-cover-free",
  referenceAudioFileId?: number,    // subido vía /v1/files/upload
  referenceAudioUrl?: string,       // o URL pública
  isInstrumental: boolean,
  lyricsOptimizer: boolean,
  audioSetting: { sampleRate, bitrate, format }
}
```

**Tab "Lyrics"** consume `POST /v1/lyrics_generation`:

```ts
lyricsGenerateRequestSchema:
{
  prompt: string (1-200),
  model: "MiniMax-M3" | "MiniMax-M2.7",
  structure?: string[]  // ["verse","chorus","bridge"]
}
```

### 5.5 File Management

**`POST /api/minimax/files/upload`** acepta `multipart/form-data` con campo `file` y opcional `purpose`. Usa `minimaxRequest({ contentType: "multipart/form-data" })` que ya existe en `lib/minimax/client.ts`.

Si el usuario sube desde UI, el form hace POST directo al endpoint interno; el BFF hace `POST /v1/files/upload` y devuelve `{ fileId, filename, bytes, purpose }`.

**Persistencia local:** se crea un registro en `LocalFile` con `externalFileId = <file_id>`, `source = "minimax-upload"`, `localPath = "remote-only"` (no descargamos el archivo a disco, MiniMax ya lo guarda).

---

## 6. State por vista (Zustand)

### 6.1 Stores

Cada store sigue el mismo patrón:

```ts
// stores/use-image-form-store.ts
"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface ImageFormState {
  prompt: string;
  refined: string;
  model: "image-01" | "image-01-live";
  aspectRatio: ImageAspectRatio;
  width?: number;
  height?: number;
  n: number;
  seed?: number;
  usePromptOptimizer: boolean;
  subjectReferences: Array<{
    id: string;
    dataUrl: string;
    fileId?: number;
    name?: string;
  }>;
  lastResponse: GenerateResponse | null;
  lastGenerationId: string | null;

  setPrompt(v: string): void;
  setRefined(v: string): void;
  setModel(v: ImageModel): void;
  // ... otros setters
  setSubjectReferences(refs: SubjectRef[]): void;
  addSubjectReference(ref: SubjectRef): void;
  removeSubjectReference(id: string): void;
  setLastResponse(r: GenerateResponse | null): void;
  reset(): void;
}

export const useImageFormStore = create<ImageFormState>()(
  persist(
    (set) => ({
      // ...initial state
      setPrompt: (v) => set({ prompt: v }),
      // ...
    }),
    {
      name: "minimax.image-form",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // outputs no se persisten
        prompt: state.prompt,
        refined: state.refined,
        model: state.model,
        aspectRatio: state.aspectRatio,
        width: state.width,
        height: state.height,
        n: state.n,
        seed: state.seed,
        usePromptOptimizer: state.usePromptOptimizer,
        subjectReferences: state.subjectReferences.map(r => ({
          id: r.id, name: r.name, fileId: r.fileId,
          // NO persistimos dataUrl (puede ser pesado)
        })),
      }),
    },
  ),
);
```

**Patrón clave:** `subjectReferences` se persisten con `fileId` (numérico) pero **sin `dataUrl`** para evitar inflar localStorage. Cuando el usuario vuelve a la página y hay refs con `fileId` pero sin `dataUrl`, el componente hace fetch de la preview vía `/api/minimax/files?source=cloned&fileId=X` o `/api/minimax/files/[id]/content` para regenerar la miniatura.

### 6.2 Hidratación SSR-safe

`stores/hydration.tsx`:

```tsx
"use client";
export function StoreHydration({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  if (!hydrated) {
    return <>{/* skeleton mínimo */}</>;
  }
  return <>{children}</>;
}
```

`app/layout.tsx` envuelve `<main>` con `<StoreHydration>`.

### 6.3 Stores a crear

| Archivo | Persiste |
|---------|----------|
| `stores/use-image-form-store.ts` | prompt, refined, model, aspect, w/h, n, seed, optimizer, subject refs (sin dataUrl) |
| `stores/use-speech-form-store.ts` | text, model, voiceId, format, speed, vol, pitch, emotion, languageBoost |
| `stores/use-music-form-store.ts` | prompt, lyrics, model, isInstrumental, lyricsOptimizer, audioSetting |
| `stores/use-video-form-store.ts` | sourceKind, model, duration, resolution, prompt, firstFrameFileId, lastFrameFileId, subjectRefs, templateId |
| `stores/use-prompts-form-store.ts` | modality, raw, style, model |
| `stores/use-files-view-store.ts` | `view: "gallery" | "table"`, `modality filter`, `search` (sin paginación en MVP) |

---

## 7. Rediseño UX (shadcn UI Kit style)

### 7.1 Layout

`app/layout.tsx` mantiene estructura base pero:

| Antes | Después |
|-------|---------|
| `<AppSidebar />` | `<AppSidebar grouped />` con secciones "Crear", "Biblioteca", "Sistema" |
| Top bar con search + bell + theme | + command palette button (`⌘K` placeholder) + plan badge (`Max · 2/3 videos`) |
| Sin footer | `<QuotaFooter />` con quota usage, link a `/files` |

### 7.2 Página `/settings` rediseñada

- **Card 1 — Plan actual** (dropdown para elegir plan, `Card` con `Badge` mostrando estado).
- **Card 2 — Plan matrix** (tabla comparativa Plus/Max/Ultra con columna activa resaltada).
- **Card 3 — Quotas en vivo** (progress bars por capability).
- **Card 4 — Capabilities operativas** (lista con badges: available/blocked/quota_exhausted/probe_required).
- **Card 5 — API key** (existente, sin cambios).
- **Card 6 — Storage** (existente, sin cambios).

### 7.3 Visor fullscreen (`components/media/image-lightbox.tsx`)

Implementado con `@radix-ui/react-dialog` (nuevo shadcn component) + Swiper nested.

**Features:**
- Apertura via click en cualquier miniatura.
- Cierre: `Esc`, click backdrop, X.
- Navegación: `←` `→` (slide anterior/siguiente).
- Zoom: `+`/`-`, scroll wheel, doble-click toggle.
- Toolbar: Download · Copy URL · "Reutilizar como subject reference" · "Usar como first_frame en video".
- A11y: `role=dialog`, `aria-modal=true`, focus trap, restore focus on close.
- Respeta `prefers-reduced-motion`.

**Wrapper components:**
- `ImageLightbox` (componente principal, recibe `items[]`).
- `useImageLightbox()` hook que abre el dialog con un item concreto.

### 7.4 Files browser híbrido (`components/files/files-browser.tsx`)

- Toggle `view: gallery | table` (persistido en `useFilesViewStore`).
- Tabs de filtro por modalidad.
- Búsqueda textual (`debounce 300ms`).
- Modo galería: grid responsive, cards con preview contextual por mime.
- Modo tabla: densa, columnas (thumbnail, modality, model, prompt truncado, fecha, costo, acciones).

### 7.5 Voice picker (`components/voices/voice-picker.tsx`)

Combobox con secciones:
- "Sistema" (system voices hardcoded + cargadas de MiniMax si endpoint existe).
- "Mis voces clonadas" (de `ClonedVoice` donde `status='active'`).
- Botón "Clonar nueva voz" abre wizard en dialog.
- Botón "Diseñar voz" abre form en dialog.

### 7.6 Quota widget

`components/plan/quota-footer.tsx` en `<footer>` del layout:
- Si `plan === "unknown"` → muestra "Configura tu plan en Settings".
- Si tiene video quota → barra compacta con used/quota + countdown al próximo reset.
- Click → navega a `/settings`.

---

## 8. Manejo de errores

| Código OpenAPI | Categoría actual | Acción UI nueva |
|----------------|------------------|------------------|
| 1004 (auth) | auth | Alert full-page: "Subscription key inválida o revocada. Revisa Settings." + CTA |
| 1008 (quota) | quota | Banner rojo persistente con CTA "Ver planes" |
| 1002 / 1039 (rate_limit) | rate_limit | Toast con countdown + retry con backoff 2s/5s/10s |
| 1026 (safety input) | safety | Alert + botón "Abrir refiner" |
| 1027 (safety output) | safety | Alert "Salida bloqueada por seguridad" |
| 2038 (no clone permission) | validation | Bloquea el voice clone wizard con mensaje claro |
| 2049 (invalid key) | auth | Alert full-page |
| plan_blocked (custom) | model_or_feature_unavailable | Card disabled con CTA "Cambiar plan" |
| quota_exhausted (custom) | quota | Banner amarillo con countdown al reset diario |

`buildMiniMaxError` no cambia. Se añade helper `errorActionFor(err: MiniMaxError, plan?: PlanId): ErrorAction` que devuelve la UI action sugerida.

---

## 9. Pruebas (Vitest)

| Archivo | Cubre |
|---------|-------|
| `tests/plans.test.ts` | `PLAN_CATALOG` shape, `getPlanCapabilities(id)`, `dailyVideoQuota` |
| `tests/quota.test.ts` | `getVideoQuotaUsage` con mock prisma, `startOfDay` en distintos TZ, conteo incluye `running`/`failed` |
| `tests/capabilities.test.ts` (extendido) | `canExecuteFeature` con combinaciones plan + quota + probe |
| `tests/voices.test.ts` | Validación `voice_id` (longitud, regex, no duplicado, no termina en `-`/`_`) |
| `tests/image-i2i.test.ts` | Transformación data URL → file_id (mock), schema `subjectReferences` |
| `tests/video-i2v.test.ts` | Body según `sourceKind`, validación cross-field (`firstFrameFileId` requerido cuando sourceKind != "text") |
| `tests/files-browser.test.ts` | Filtrado por modality, search, persistencia de view toggle |
| `tests/image-lightbox.test.ts` | Teclado, focus trap, navegación entre items |
| `tests/stores/persistence.test.ts` | Round-trip localStorage, `partialize` excluye outputs y dataUrl |
| `tests/agent-templates.test.ts` | `GET /api/minimax/video/templates` cache TTL |

E2E manual documentado en `docs/07-features-faltantes.md`:
1. Crear imagen i2i con subject reference.
2. Usar esa imagen como first_frame en video i2v.
3. Clonar voz, generar TTS con la voz clonada.
4. Verificar contador de video quota en sidebar.

---

## 10. Riesgos y mitigaciones

| Riesgo | Mitigación |
|--------|------------|
| Quota local desincronizada con cuota real (consumo desde otro cliente) | Banner persistente "Esta cuota es local. MiniMax puede aplicar cuota adicional." |
| `voice_id` expirado silencioso (168h) | Hook `useVoices` marca expiradas al cargar y las filtra del picker |
| Plan `unknown` deja app inutilizable | UI nunca debe bloquear: con `unknown` todo deshabilitado pero con CTA "Configura tu plan en Settings" |
| `image-01-live` no documentado en uso general | Detrás de capability flag + plan check |
| Templates Video Agent cambian | `GET /api/minimax/video/templates` cache TTL 1h; degradar a error accionable si cambia el shape |
| localStorage crece | `partialize` guarda solo inputs; cap a 4MB por store validado en dev |
| Subject refs sin `dataUrl` tras refresh | Componente hace lazy-fetch del thumbnail cuando `fileId` está presente pero `dataUrl` no |
| Race condition en quota counter | SWR con `dedupingInterval: 5_000` ya configurado, `mutate()` explícito tras cada video exitoso |
| Persistencia Zustand rompe SSR | `<StoreHydration>` wrapper + `partialize` cuidadoso |

---

## 11. Orden de implementación

```
Fase 0 — Base
  - Instalar zustand
  - Crear lib/minimax/plans.ts + lib/usage/quota.ts
  - Migración Prisma: UserPlan + ClonedVoice + campos nuevos en Generation

Fase 1 — Plan & Capabilities
  - GET/PUT /api/minimax/plan
  - useCapabilities extendido
  - Settings UI con plan matrix
  - Sidebar plan badge + quota footer widget

Fase 2 — Files & Visor
  - useFiles hook (filtros)
  - FilesBrowser híbrido
  - ImageLightbox
  - FilePickerDialog compartido

Fase 3 — Image i2i
  - Extender lib/minimax/image.ts (subjectReference, width/height, seed)
  - POST /api/minimax/files/upload
  - lib/minimax/files.ts
  - UI image con subject refs

Fase 4 — Voices
  - lib/minimax/voices.ts + lib/minimax/speech.ts clone/design
  - Endpoints /api/minimax/speech/voices/*
  - VoiceCloneWizard
  - VoiceDesignForm
  - VoicePicker compartido

Fase 5 — Speech async
  - lib/minimax/speech.ts async
  - Endpoints /api/minimax/speech/async/*
  - UI tab async con polling

Fase 6 — Music cover + Lyrics
  - lib/minimax/music.ts cover + lib/minimax/lyrics.ts
  - UI tabs cover + lyrics

Fase 7 — Video multi-tarea
  - lib/minimax/video.ts (i2v/fl2v/s2v)
  - POST /api/minimax/video/tasks ampliado
  - POST /api/minimax/video/agent
  - GET /api/minimax/video/templates
  - UI tabs por sourceKind

Fase 8 — Layout polish + Zustand stores
  - AppSidebar agrupado
  - QuotaFooter
  - Stores use-*-form-store.ts
  - StoreHydration wrapper

Fase 9 — Tests + docs
  - Tests Vitest (lista en sección 9)
  - docs/06-capabilities-y-planes.md
  - docs/07-features-faltantes.md
  - Actualizar README con plan badge y command palette
```

---

## 12. Documentación a actualizar/crear

### 12.1 Nuevos

- `minimax-media-console-docs/06-capabilities-y-planes.md` — Catálogo Plus/Max/Ultra, matriz capability × plan, flujo de configuración de plan, ejemplos de uso de quota.
- `minimax-media-console-docs/07-features-faltantes.md` — Lista de features añadidas en este PR con ejemplos de uso, payloads esperados, troubleshooting.

### 12.2 Por actualizar (gaps, NO modificados en este PR)

- `docs/02-diseno-tecnico-especificaciones.md` → secciones 1 (stack) y 3 (estructura): añadir zustand, rutas nuevas, módulos nuevos.
- `docs/03-alcance-mvp.md` → sección 3.7 (Imagen), 3.8 (Speech), 3.10 (Video): añadir sub-sección "image-to-image", "t2a async", "voice clone/design", "music cover", "video agent".
- `docs/04-plan-implementacion.md` → añadir Fase 11+ cubriendo el alcance de este PR.
- `docs/05-roadmap.md` → mover features de roadmap a "completado" cuando aplique.

Estos gaps se listan al final del spec; el usuario los aborda en su propia rama de docs.

---

## 13. Criterios de aceptación

- [ ] El usuario puede elegir un plan en `/settings` (Plus/Max/Ultra) y la app refleja las capabilities correctas en menos de 1s.
- [ ] El contador de video quota en sidebar refleja el consumo real local y se actualiza tras cada `POST /api/minimax/video/tasks` exitoso.
- [ ] Image i2i funciona con 1-3 subject references (subidas vía drag&drop o elegidas desde `/files`).
- [ ] Video acepta tabs por `sourceKind` (text/i2v/fl2v/s2v/agent) y cada uno envía el body correcto al endpoint.
- [ ] Voice clone wizard completo: upload audio → configurar voice_id → preview → guardar en `ClonedVoice`.
- [ ] Voice picker muestra system voices + voces activas (no expiradas).
- [ ] Files browser tiene tabs por modalidad, búsqueda, toggle tabla/galería persistente.
- [ ] Visor fullscreen abre desde cualquier miniatura de imagen, soporta teclado, zoom, y navegación entre items.
- [ ] Estado de cada vista (prompt, modelo, parámetros) persiste tras refresh o cambio de ruta.
- [ ] `npm run validate` pasa sin errores (lint + format + typecheck).
- [ ] `npm test` pasa todos los tests nuevos.
- [ ] `docs/06` y `docs/07` están creados y enlazados desde README.

---

## 14. Fuera de alcance (explícito)

- Command palette (`⌘K`) funcional → placeholder en top bar, implementación v2.
- Bulk delete/download de archivos.
- Edición de feature flags manuales desde UI (`ENABLE_VIDEO` etc.).
- Sistema de proyectos/colecciones para agrupar generaciones.
- Voice clone con ASR similarity check (`text_validation` + `accuracy`) → v2.
- Music cover preprocess (`/v1/music_cover/preprocess`) → v2.
- Subida de archivos `purpose: "pdf"|"docx"|"txt"|"jsonl"` a File Management → v2 (solo soportamos `voice_clone` purpose en este PR).
- Endpoint real de `GET /v1/account/plan` → no existe en la documentación oficial consultada; auto-detect queda como heurística opcional sobre `/v1/token_plan/remains`.