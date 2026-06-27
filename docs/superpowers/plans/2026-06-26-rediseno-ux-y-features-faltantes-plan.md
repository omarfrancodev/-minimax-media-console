# Plan de implementación — Rediseño UX + features faltantes

**Spec:** `docs/superpowers/specs/2026-06-24-rediseno-ux-y-features-faltantes-design.md`
**Fecha:** 2026-06-26
**Estrategia:** TDD donde aplique (lógica de negocio, validadores, helpers puros). UI primero visual + componente, tests después para lógica no-visual.
**Convención de tests:** Vitest. Cada test nombra el comportamiento, no la implementación.

---

## Convenciones del plan

- ✅ = task completo
- 🧪 = incluye tests
- 📦 = requiere migración Prisma
- 🎨 = UI only
- ⏱️ = bloqueante del siguiente (no se puede paralelizar)
- 🔀 = paralelizable con otros del mismo bloque

Cada task sigue:
- **Qué:** descripción concreta del cambio
- **Cómo:** archivos a tocar con referencia a líneas si aplica
- **TDD:** si aplica, test que falla primero → implementación → test verde
- **Done:** criterio de aceptación

---

## Fase 0 — Base (bloqueante)

### Task 0.1 — Instalar zustand

- **Qué:** añadir `zustand` a `package.json` dependencies
- **Cómo:** `pnpm add zustand` (o npm si el proyecto usa npm; verificar `pnpm-lock.yaml` en raíz)
- **Done:** `pnpm install` ok, import funciona en archivo dummy, `npm run typecheck` ok

### Task 0.2 📦 — Migración Prisma: UserPlan + ClonedVoice + campos nuevos en Generation

- **Qué:** crear migración con:
  - Nueva tabla `UserPlan`
  - Nueva tabla `ClonedVoice`
  - Campos en `Generation`: `sourceKind String?`, `subjectFileIds String?` (JSON array), `asyncTaskId String?`
- **Cómo:**
  - Editar `prisma/schema.prisma` según spec sección 4.2 y 5.3
  - `pnpm prisma migrate dev --name plans_clonedvoices_extended_generation`
- **TDD:** no aplica (schema)
- **Done:** `prisma migrate dev` ok, `pnpm prisma generate` ok, `dev.db` contiene las tablas nuevas

### Task 0.3 — Crear `lib/minimax/plans.ts`

- **Qué:** módulo con `PlanId`, `PlanCapabilities`, `PLAN_CATALOG`
- **Cómo:** crear archivo nuevo según spec sección 4.1
- **TDD 🧪:** `tests/plans.test.ts`:
  - `PLAN_CATALOG.plus.dailyVideoQuota === 0`
  - `PLAN_CATALOG.max.dailyVideoQuota === 3`
  - `PLAN_CATALOG.ultra.dailyVideoQuota === 5`
  - `PLAN_CATALOG.plus.videoImageToVideo === false`
  - `PLAN_CATALOG.max.videoAgent === true`
  - `getPlanCapabilities("invalid")` → `"unknown"`
- **Done:** tests verdes, typecheck ok

### Task 0.4 — Crear `lib/usage/quota.ts`

- **Qué:** `VideoQuotaUsage` interface, `getVideoQuotaUsage(plan: PlanId)`, helper `startOfDayLocal()`
- **Cómo:** crear archivo nuevo según spec sección 4.4
- **TDD 🧪:** `tests/quota.test.ts`:
  - mock `prisma.generation.count`, devuelve `5`
  - `getVideoQuotaUsage("max")` → `{ usedToday: 5, remaining: max(3-5, -2), dailyQuota: 3 }` (negative remaining permitido, UI mostrará agotado)
  - `startOfDayLocal()` retorna Date con hours=0, minutes=0, seconds=0
  - incluye statuses `completed`, `running`, `failed` (no `pending`/`cancelled`)
- **Done:** tests verdes, typecheck ok

---

## Fase 1 — Plan & Capabilities (depende de Fase 0)

### Task 1.1 — Endpoint `GET /api/minimax/plan`

- **Qué:** devuelve plan activo o `unknown`
- **Cómo:**
  - Crear `app/api/minimax/plan/route.ts`
  - GET: `prisma.userPlan.findFirst({ orderBy: { detectedAt: 'desc' } })`
  - Si hay registro → devuelve `getPlanCapabilities(record.plan)`. Si no → `getPlanCapabilities("unknown")`
- **TDD:** no aplica (route handler thin)
- **Done:** `curl http://localhost:3000/api/minimax/plan` → JSON con shape correcto

### Task 1.2 — Endpoint `PUT /api/minimax/plan`

- **Qué:** crea/actualiza plan manual
- **Cómo:**
  - Añadir handler `PUT` en `app/api/minimax/plan/route.ts`
  - Body: `{ plan: "plus"|"max"|"ultra" }`
  - Validar con Zod inline
  - `prisma.userPlan.create({ data: { plan, source: "manual" } })` (no update, mantener historial)
- **TDD 🧪:** test mínimo con `vi.mock("@/lib/db")` validando que:
  - plan inválido → 400
  - plan válido → 200 con capabilities correctas
- **Done:** `curl -X PUT -d '{"plan":"max"}' http://localhost:3000/api/minimax/plan` → 200, registro creado en DB

### Task 1.3 — Extender `lib/minimax/capabilities.ts`

- **Qué:** añadir `getEffectiveCapabilities()` y enriquecer `canExecuteFeature()`
- **Cómo:** según spec sección 4.5
- **TDD 🧪:** extender `tests/capabilities.test.ts`:
  - `canExecuteFeature(video, undefined, "plus")` → `{ ok: false, reason: "plan_blocked" }`
  - `canExecuteFeature(video, probe_available, "max")` con quota agotada → `{ ok: false, reason: "quota_exhausted" }`
  - `canExecuteFeature(image, undefined, "unknown")` → `{ ok: false, reason: "plan_blocked" }`
- **Done:** tests verdes

### Task 1.4 — Endpoint `GET /api/minimax/capabilities` ampliado

- **Qué:** devolver `plan` + `quotas` en el snapshot
- **Cómo:** modificar handler existente para usar `getEffectiveCapabilities()`
- **TDD:** no aplica
- **Done:** curl devuelve `{ ok: true, data: { plan: {...}, features, probes, quotas: { video: {...} } } }`

### Task 1.5 — Hook `useCapabilities` extendido

- **Qué:** tipar nuevo shape, añadir `canExecute(featureId)` helper
- **Cómo:** modificar `hooks/use-capabilities.ts`
- **TDD:** no aplica (SWR wrapper)
- **Done:** `useCapabilities().canExecute("video")` retorna boolean basado en plan+quota+probe

### Task 1.6 🎨 — Componente `components/plan/plan-selector.tsx`

- **Qué:** dropdown para elegir plan
- **Cómo:** componente client-side, usa `useCapabilities` + `PUT /api/minimax/plan` con toast de éxito
- **Done:** seleccionar plan recarga capabilities, sidebar badge se actualiza

### Task 1.7 🎨 — Componente `components/plan/plan-matrix.tsx`

- **Qué:** tabla comparativa 3 columnas (Plus/Max/Ultra) estilo pricing page
- **Cómo:** componente presentacional, recibe `currentPlan` y resalta columna activa
- **Done:** renderiza correctamente, columna activa con ring `border-primary`

### Task 1.8 🎨 — Componente `components/plan/quota-bars.tsx`

- **Qué:** barras de progreso por capability
- **Cómo:** recibe `quotas: VideoQuotaUsage[]`, renderiza `Progress` de shadcn
- **Done:** barra refleja used/remaining correctamente

### Task 1.9 🎨 — Refactor `/settings/page.tsx`

- **Qué:** reemplazar implementación actual con cards nuevos
- **Cómo:** según spec sección 7.2, mantener cards de API key + storage
- **Done:** página renderiza, plan selector funciona, matriz visible

### Task 1.10 🎨 — Sidebar con plan badge (`AppSidebar`)

- **Qué:** badge persistente en sidebar header mostrando `Max · 2/3 videos`
- **Cómo:** modificar `components/layout/app-sidebar.tsx`, consumir `useCapabilities`
- **Done:** badge visible, actualiza tras `useCapabilities().refresh()`

### Task 1.11 🎨 — Quota footer widget

- **Qué:** `<footer>` con barra compacta de quota + link a settings
- **Cómo:** nuevo `components/plan/quota-footer.tsx`, integrar en `app/layout.tsx`
- **Done:** visible en desktop, no rompe mobile nav

---

## Fase 2 — Files & Visor (depende de Fase 0)

### Task 2.1 — `lib/storage/query-files.ts` helper

- **Qué:** helper que filtra `Generation` por modality + search + paginación
- **Cómo:** función `queryLocalFiles(params)` que retorna `{ items, total }`
- **TDD 🧪:** `tests/files-query.test.ts` con mock prisma:
  - filtro `modality: "image"` aplica `where: { outputPath: { not: null }, modality: "image" }`
  - search normaliza case, busca en `title`, `inputSummary`, `prompt`
  - take clamp [1, 200]
- **Done:** tests verdes

### Task 2.2 — Endpoint `GET /api/minimax/files` ampliado

- **Qué:** aceptar query params `modality`, `search`, `take`, `skip`
- **Cómo:** modificar handler existente, usar `queryLocalFiles`
- **Done:** `curl '/api/minimax/files?modality=image&search=gato'` retorna filtrado

### Task 2.3 — Hook `useFiles`

- **Qué:** hook SWR que retorna `{ items, total, isLoading, error, refresh }`
- **Cómo:** nuevo `hooks/use-files.ts`, key incluye filtros
- **TDD:** no aplica
- **Done:** hook retorna shape esperado

### Task 2.4 — Store `useFilesViewStore`

- **Qué:** Zustand persistido para toggle gallery/table + filtros
- **Cómo:** según spec sección 6.3
- **TDD 🧪:** `tests/stores/files-view-store.test.ts`:
  - toggle persiste en localStorage
  - `setModality("image")` cambia filtro
- **Done:** tests verdes

### Task 2.5 🎨 — Componente `components/files/file-card.tsx`

- **Qué:** card con preview contextual por mime
- **Cómo:** componente presentacional, recibe `item: GenerationRow`
- **Done:** imagen → `<img>`, audio → `<audio>`, video → `<video muted>`, otros → ícono

### Task 2.6 🎨 — Componente `components/files/files-browser.tsx`

- **Qué:** browser híbrido con toggle y filtros
- **Cómo:** consume `useFiles` + `useFilesViewStore`
- **Done:** toggle funciona, filtros aplican, vista gallery/table ambas renderizan

### Task 2.7 — Refactor `/files/page.tsx`

- **Qué:** reemplazar tabla plana con `<FilesBrowser />`
- **Cómo:** mantener server-side initial data si quieres (precarga), luego hidratar con SWR
- **Done:** página usa componente, no duplica lógica

### Task 2.8 — Instalar shadcn `dialog`

- **Qué:** añadir componente Dialog (Radix) al proyecto
- **Cómo:** `npx shadcn@latest add dialog` (verificar que respeta `components.json` actual)
- **Done:** `components/ui/dialog.tsx` creado, funciona en página de prueba

### Task 2.9 🎨 — Componente `components/media/image-lightbox.tsx`

- **Qué:** visor fullscreen con keyboard nav + zoom
- **Cómo:** usa `Dialog` shadcn + Swiper nested según spec sección 7.3
- **Done:** abre/cierra con Esc, navega con flechas, zoom con +/-, toolbar visible

### Task 2.10 🧪 — Tests image-lightbox

- **Qué:** comportamiento de teclado y focus
- **Cómo:** `tests/image-lightbox.test.tsx` con `@testing-library/react`:
  - `Esc` cierra dialog
  - `ArrowRight` cambia slide activo
  - focus trap activo cuando abierto
  - focus restaurado al elemento que abrió
- **Done:** tests verdes

### Task 2.11 🎨 — Componente `components/files/file-picker-dialog.tsx`

- **Qué:** dialog reutilizable que abre gallery de `/files` en modo selección
- **Cómo:** recibe `onSelect(items)`, `accept: "image"|"audio"|"video"`, `multiple: boolean`
- **Done:** invocable desde image/video/music sin acoplamiento

---

## Fase 3 — Image i2i (depende de Fase 2.11)

### Task 3.1 — `lib/minimax/files.ts`

- **Qué:** wrapper `uploadFileToProvider(file, purpose)` que llama `/v1/files/upload`
- **Cómo:** usa `minimaxRequest` con `contentType: "multipart/form-data"`
- **TDD 🧪:** `tests/files-upload.test.ts`:
  - mock `minimaxRequest`, valida que se pasa `multipart/form-data`
  - retorna `{ fileId, filename, bytes }` mapeando response
  - error 1004 → `MiniMaxError` con `kind: "auth"`
- **Done:** tests verdes

### Task 3.2 — Endpoint `POST /api/minimax/files/upload`

- **Qué:** BFF que recibe multipart, llama `uploadFileToProvider`, persiste `LocalFile`
- **Cómo:** `app/api/minimax/files/upload/route.ts`
- **Done:** upload desde form funciona, registro `LocalFile` con `externalFileId` correcto

### Task 3.3 — Extender `lib/minimax/image.ts`

- **Qué:** `generateImage` acepta `subjectReference?: Array<{ type, imageFile }>`
- **Cómo:** mapear a body OpenAPI según spec sección 5.1
- **TDD 🧪:** `tests/image-i2i.test.ts`:
  - sin `subjectReference` → body igual a antes
  - con 1 ref → body incluye `subject_reference: [{ type: "character", image_file: "..." }]`
  - con más de 3 → Zod rechaza
- **Done:** tests verdes

### Task 3.4 — Extender schema `imageGenerateRequestSchema`

- **Qué:** añadir campos según spec sección 5.1
- **Cómo:** editar `lib/minimax/schemas.ts`
- **TDD:** cubierto por 3.3
- **Done:** schema valida correctamente

### Task 3.5 — Endpoint `POST /api/minimax/image/generate` ampliado

- **Qué:** manejar `subjectReferences`:
  1. Si algún ref tiene `dataUrl` → guardar local + subir a `/v1/files/upload` para obtener `file_id`
  2. Si plan no permite `imageToImage` → 403 `reason: "plan_blocked"`
  3. Llamar `generateImage()` con `subject_reference` shape
  4. Persistir `subjectFileIds` en `Generation`
- **Cómo:** modificar `app/api/minimax/image/generate/route.ts`
- **Done:** i2i funcional end-to-end, generación en DB tiene `subjectFileIds` JSON

### Task 3.6 — Store `useImageFormStore`

- **Qué:** Zustand persistido según spec sección 6.1
- **Cómo:** `stores/use-image-form-store.ts`
- **TDD 🧪:** `tests/stores/image-form-store.test.ts`:
  - setPrompt actualiza estado
  - partialize excluye `lastResponse`
  - partialize excluye `dataUrl` de `subjectReferences`
  - round-trip localStorage preserva `fileId`
- **Done:** tests verdes

### Task 3.7 🎨 — Refactor `/image/page.tsx`

- **Qué:** integrar store, nueva sección "Subject references"
- **Cómo:** según spec sección 5.1
- **Done:** drop zone + picker funcional, refs visibles como thumbnails

### Task 3.8 🎨 — Refactor output section con click-to-lightbox

- **Qué:** cada thumbnail en grid abre ImageLightbox
- **Cómo:** usar `useImageLightbox` hook + `<ImageLightbox />` wrapper
- **Done:** click en output abre fullscreen, navegar entre n imágenes funciona

---

## Fase 4 — Voices (depende de Fase 1, Fase 3.2)

### Task 4.1 🧪 — Validador `voice_id`

- **Qué:** helper `validateVoiceId(s: string): { ok: boolean, error?: string }`
- **Cómo:** reglas del OpenAPI: 8-256 chars, empieza con letra, solo `[a-zA-Z0-9_-]`, no termina en `-`/`_`, no duplicado
- **TDD 🧪:** `tests/voice-id.test.ts`:
  - casos válidos: `MiniMax001`, `my_voice-1`
  - inválidos: `short` (<8), `1abc` (empieza con número), `myvoice-` (termina en -), `myvoice_` (termina en _), `café` (caracteres no permitidos)
- **Done:** tests verdes

### Task 4.2 — `lib/minimax/voices.ts`

- **Qué:** `listSystemVoices()` (hardcoded seed), `listClonedVoicesFromProvider()` (futuro), `uploadCloneAudio()`, `cloneVoice()`, `designVoice()`, `deleteVoice()`
- **Cómo:** wrappers sobre `minimaxRequest`
- **TDD 🧪:** `tests/voices.test.ts`:
  - `cloneVoice` body correcto
  - `designVoice` body correcto
  - validaciones de `voice_id`
- **Done:** tests verdes

### Task 4.3 — Endpoint `GET /api/minimax/speech/voices`

- **Qué:** devuelve `{ system: SystemVoice[], cloned: ClonedVoice[] }`, filtra expiradas
- **Cómo:** `app/api/minimax/speech/voices/route.ts`
- **Done:** `curl /api/minimax/speech/voices` → JSON con shape correcto, expiradas excluidas

### Task 4.4 — Endpoint `POST /api/minimax/speech/voice/clone`

- **Qué:** recibe multipart (audio sample), llama upload + clone, persiste `ClonedVoice`
- **Cómo:** `app/api/minimax/speech/voice/clone/route.ts`
- **Validaciones:** duración 10s-5min, tamaño ≤20MB, formatos mp3/m4a/wav
- **Done:** clone end-to-end funciona, `ClonedVoice` con `expiresAt = createdAt + 168h`

### Task 4.5 — Endpoint `POST /api/minimax/speech/voice/design`

- **Qué:** prompt → voice_id + trial_audio, decodifica hex → storage local
- **Cómo:** `app/api/minimax/speech/voice/design/route.ts`
- **Done:** design end-to-end funciona, `ClonedVoice` con `previewLocalPath`

### Task 4.6 — Endpoint `DELETE /api/minimax/speech/voices/[voiceId]`

- **Qué:** marca `status="deleted"`, llama provider DELETE
- **Cómo:** `app/api/minimax/speech/voices/[voiceId]/route.ts`
- **Done:** voice desaparece del picker, registro en DB actualizado

### Task 4.7 — Hook `useVoices`

- **Qué:** SWR que retorna system + cloned voices, refetch tras crear/borrar
- **Cómo:** `hooks/use-voices.ts`
- **Done:** hook retorna shape esperado, se actualiza tras mutaciones

### Task 4.8 — Job de expiración

- **Qué:** marcar `status="expired"` las voces cuyo `expiresAt < now`
- **Cómo:** función `expireVoices()` en `lib/minimax/voices.ts`, llamada desde `GET /speech` (lazy) y desde cron-like en `SWRProvider` revalidate
- **TDD 🧪:** test que crea `ClonedVoice` con `expiresAt` en pasado, llama función, verifica status
- **Done:** voces expiradas no aparecen en picker

### Task 4.9 🎨 — Componente `components/voices/voice-picker.tsx`

- **Qué:** combobox con secciones Sistema / Clonadas + botones para clonar/diseñar
- **Cómo:** usa `useVoices` + abre dialogs
- **Done:** muestra voces agrupadas, expiradas con badge rojo

### Task 4.10 🎨 — Componente `components/voices/voice-clone-wizard.tsx`

- **Qué:** wizard 3 pasos (upload, prompt opcional, preview)
- **Cómo:** usa `react-hook-form` o state local (decisión: state local con Tabs)
- **Done:** flujo completo crea voz y la muestra en picker

### Task 4.11 🎨 — Componente `components/voices/voice-design-form.tsx`

- **Qué:** form simple con prompt + preview_text + opcional voice_id
- **Cómo:** dialog que llama endpoint, muestra trial_audio
- **Done:** voice design funcional

---

## Fase 5 — Speech async (depende de Fase 0)

### Task 5.1 — Extender `lib/minimax/speech.ts`

- **Qué:** `createSpeechAsyncTask(params)`, `getSpeechAsyncTask(taskId)`, `downloadSpeechAsyncFile(fileId)`
- **Cómo:** wrappers sobre `minimaxRequest` con endpoints `t2aAsync` y `t2aAsyncTask`
- **TDD 🧪:** `tests/speech-async.test.ts`:
  - `createSpeechAsyncTask` body correcto (model, text, voice_setting, audio_setting, subtitle_enable, language_boost)
  - `getSpeechAsyncTask` retorna `{ status, file_id }`
- **Done:** tests verdes

### Task 5.2 — Endpoints `/api/minimax/speech/async/*`

- **Qué:** `POST` crea task, `GET [id]` poll status, `POST [id]/download` descarga a storage
- **Cómo:** 3 route handlers
- **Done:** curl manual completo: crear → poll → download

### Task 5.3 — Store `useSpeechFormStore`

- **Qué:** Zustand con text, model, voiceId, format, speed, vol, pitch, emotion, languageBoost, subtitleEnable
- **Cómo:** según spec
- **TDD 🧪:** `tests/stores/speech-form-store.test.ts`
- **Done:** tests verdes

### Task 5.4 🎨 — Refactor `/speech/page.tsx` con tabs

- **Qué:** tabs Síncrono / Async / Clonar / Diseñar
- **Cómo:** reorganizar página actual + nuevas tabs
- **Done:** navegación entre tabs funciona, estado por tab persiste

---

## Fase 6 — Music cover + Lyrics (depende de Fase 3.2)

### Task 6.1 — Extender `lib/minimax/music.ts`

- **Qué:** `generateMusic` con soporte cover: `referenceAudioFileId`, `isInstrumental`, `lyricsOptimizer`, `audioSetting`
- **Cómo:** mapear a body OpenAPI según spec sección 5.4
- **TDD 🧪:** `tests/music.test.ts`:
  - model `music-2.6` → no requiere lyrics si `isInstrumental: true`
  - model `music-cover` → requiere `referenceAudioFileId` o `referenceAudioUrl`
- **Done:** tests verdes

### Task 6.2 — `lib/minimax/lyrics.ts`

- **Qué:** `generateLyrics(params)` que llama `/v1/lyrics_generation`
- **Cómo:** wrapper sobre `minimaxRequest`
- **TDD 🧪:** test de body shape
- **Done:** tests verdes

### Task 6.3 — Endpoint `POST /api/minimax/music/lyrics`

- **Qué:** recibe `{ prompt, model, structure? }`, devuelve lyrics
- **Cómo:** nuevo route handler
- **Done:** endpoint funcional

### Task 6.4 — Store `useMusicFormStore`

- **Qué:** Zustand con prompt, lyrics, model, isInstrumental, lyricsOptimizer, audioSetting
- **TDD 🧪:** `tests/stores/music-form-store.test.ts`
- **Done:** tests verdes

### Task 6.5 🎨 — Refactor `/music/page.tsx` con tabs

- **Qué:** tabs Generar / Cover / Lyrics
- **Cómo:** reorganizar página actual + nuevas tabs
- **Done:** tabs funcionan, estado persiste

---

## Fase 7 — Video multi-tarea (depende de Fase 1.4, Fase 3.2)

### Task 7.1 — Extender `lib/minimax/video.ts`

- **Qué:** `createVideoTask` con `sourceKind`, `firstFrameFileId`, `lastFrameFileId`, `subjectReferences`; nueva `createVideoAgentTask`, nueva `getVideoAgentTaskStatus`, nueva `listVideoAgentTemplates`
- **Cómo:** mapear a body OpenAPI según spec sección 5.2
- **TDD 🧪:** `tests/video-i2v.test.ts`:
  - `sourceKind: "first_frame"` sin `firstFrameFileId` → Zod rechaza
  - body de i2v incluye `first_frame_image` con formato correcto (URL pública o base64)
  - agent task body shape
- **Done:** tests verdes

### Task 7.2 — Extender `videoCreateRequestSchema`

- **Qué:** añadir campos según spec sección 5.2
- **Cómo:** editar `lib/minimax/schemas.ts`
- **TDD:** cubierto por 7.1
- **Done:** schema valida cross-field correctamente

### Task 7.3 — Endpoint `POST /api/minimax/video/tasks` ampliado

- **Qué:** según `sourceKind`, enviar al provider con campos correctos
- **Cómo:** modificar handler existente
- **Validaciones:** si plan no permite video → 403 `plan_blocked`; si quota agotada → 429 `quota_exhausted`
- **Done:** los 4 source kinds funcionan

### Task 7.4 — Endpoint `POST /api/minimax/video/agent`

- **Qué:** nuevo endpoint para Video Agent templates
- **Cómo:** `app/api/minimax/video/agent/route.ts`
- **Done:** agent task creado correctamente

### Task 7.5 — Endpoint `GET /api/minimax/video/templates`

- **Qué:** devuelve lista hardcoded de templates con TTL 1h en memoria
- **Cómo:** `app/api/minimax/video/templates/route.ts`
- **TDD 🧪:** `tests/agent-templates.test.ts`:
  - primer call → carga templates
  - segundo call dentro de TTL → cache
  - invalidación al pasar TTL
- **Done:** tests verdes

### Task 7.6 — Store `useVideoFormStore`

- **Qué:** Zustand con sourceKind, model, duration, resolution, prompt, firstFrameFileId, lastFrameFileId, subjectRefs, templateId
- **TDD 🧪:** `tests/stores/video-form-store.test.ts`
- **Done:** tests verdes

### Task 7.7 🎨 — Refactor `/video/page.tsx` con tabs

- **Qué:** tabs por sourceKind según spec sección 5.2
- **Cómo:** reorganizar página actual
- **Done:** tabs funcionan, validación cross-field en UI (deshabilitar submit si falta first frame)

---

## Fase 8 — Layout polish + Zustand stores restantes (depende de Fase 1, Fase 2)

### Task 8.1 — Store `usePromptsFormStore`

- **TDD 🧪:** `tests/stores/prompts-form-store.test.ts`
- **Done:** tests verdes

### Task 8.2 🎨 — `AppSidebar` agrupado

- **Qué:** secciones "Crear", "Biblioteca", "Sistema"
- **Cómo:** modificar `components/layout/app-sidebar.tsx`
- **Done:** sidebar agrupado, plan badge visible, mobile nav consistente

### Task 8.3 — `StoreHydration` wrapper

- **Qué:** componente client-side que evita SSR mismatch
- **Cómo:** `stores/hydration.tsx`
- **Done:** `app/layout.tsx` envuelve `<main>` con `<StoreHydration>`

### Task 8.4 🎨 — Command palette placeholder

- **Qué:** botón `⌘K` en top bar (sin funcionalidad, abre dialog vacío v2)
- **Cómo:** nuevo componente placeholder
- **Done:** botón visible, no rompe layout

### Task 8.5 🧪 — Test integración: persistencia completa

- **Qué:** E2E test que simula: editar prompt en image → navegar a dashboard → volver → prompt preservado
- **Cómo:** Vitest + jsdom + `@testing-library/react`
- **Done:** test verde

---

## Fase 9 — Tests + docs (depende de todas las anteriores)

### Task 9.1 🧪 — Tests integración finales

- **Qué:** smoke tests por endpoint crítico
- **Cómo:** Vitest con mocks de prisma y minimaxRequest
- **Done:** `npm test` pasa todos los tests

### Task 9.2 — Crear `docs/06-capabilities-y-planes.md`

- **Qué:** documentación de planes Plus/Max/Ultra, matriz capability × plan, ejemplos
- **Cómo:** nuevo archivo en `minimax-media-console-docs/`
- **Done:** archivo creado, formato consistente con `01-05`

### Task 9.3 — Crear `docs/07-features-faltantes.md`

- **Qué:** lista de features añadidas con payloads y troubleshooting
- **Cómo:** nuevo archivo en `minimax-media-console-docs/`
- **Done:** archivo creado

### Task 9.4 — Actualizar README

- **Qué:** añadir sección "Plan configuration" + nueva estructura de rutas
- **Cómo:** editar README.md
- **Done:** README actualizado

### Task 9.5 — Validar todo

- **Qué:** `npm run validate` (lint + format + typecheck + tests)
- **Cómo:** ejecutar
- **Done:** sin errores

### Task 9.6 — Commit final y PR

- **Qué:** commit con mensaje convencional, abrir PR
- **Cómo:** `git add . && git commit -m "feat: redesign UX + add missing provider features"` (sin firmar push, dejar al usuario)
- **Done:** commit limpio, listo para PR

---

## Mapa de paralelización

**Bloque A (paralelo, Fase 0):** Tasks 0.1, 0.2 (0.3 y 0.4 dependen de 0.2)

**Bloque B (paralelo, Fase 1):** Tasks 1.1-1.5 (lógica); 1.6-1.11 (UI, depende de 1.5)

**Bloque C (paralelo, Fase 2):** Tasks 2.1-2.4 (data); 2.5-2.7 (UI files browser); 2.8-2.11 (lightbox + picker)

**Bloque D (secuencial):** Fase 3 depende de Bloque C (Task 2.11 file picker)

**Bloque E (paralelo, Fase 4 y 5):** Tasks voces + speech async (no compiten)

**Bloque F (secuencial):** Fase 6 y 7 dependen de Fase 3 (file upload helper)

**Bloque G (Fase 8, paralelo a E/F):** Stores Zustand que no dependen de features nuevas

**Bloque H (final):** Fase 9

---

## Estimación

| Fase | Tasks | Tipo |
|------|-------|------|
| 0 | 4 | Base + tests |
| 1 | 11 | Capabilities + UI |
| 2 | 11 | Files + Visor |
| 3 | 8 | Image i2i |
| 4 | 11 | Voices |
| 5 | 4 | Speech async |
| 6 | 5 | Music cover + Lyrics |
| 7 | 7 | Video multi-tarea |
| 8 | 5 | Layout + stores |
| 9 | 6 | Tests + docs |
| **Total** | **72** | |

**Tiempo estimado para implementación:** ~3-5 días de trabajo continuo para un dev mid-senior con contexto del proyecto.

---

## Riesgos durante implementación

1. **Hydration mismatch de Zustand:** si los stores se hidratan antes de que React termine el primer render → warning. Mitigación: `<StoreHydration>` wrapper.
2. **`dataUrl` muy pesado:** un usuario podría pegar imagen de 5MB → localStorage quota. Mitigación: cap 2MB por store, validado en dev con `try/catch`.
3. **Cambio de schema Prisma afecta migraciones existentes:** la migración añade tablas nuevas, no rompe. Pero si el usuario ya tiene datos en `Generation`, los nuevos campos quedan `null`. Mitigación: usar `?` (nullable).
4. **`useVideoTask` polling chokes cuando hay 5+ tareas concurrentes:** Mitigación: dedup en SWR + max 3 tasks activas en UI.
5. **`image-01-live` y `I2V-01-*` son modelos nuevos del provider:** pueden no estar en todos los planes. Mitigación: capability flag dinámico basado en probe + plan.

---

## Criterio de salida

Cuando:
- `npm run validate` pasa
- `npm test` pasa todos los tests
- `docs/06` y `docs/07` existen y están enlazados
- Las 9 fases tienen ✅ en sus tasks

→ Spec implementado. Listo para PR.