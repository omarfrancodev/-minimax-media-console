# MiniMax Media Console

Consola web local para explorar y operar capacidades multimedia de MiniMax desde una sola interfaz, usando una API key propia protegida en server-side.

> La API key **nunca** sale del servidor. El navegador solo habla con el BFF de Next.js.

---

## 1. Stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Prisma 6** + **SQLite** para historial, usage snapshots, capability checks, feature flags, local files, prompt templates
- **Tailwind CSS** + **shadcn/ui** (componentes en `components/ui/`) para la base visual
- **SWR** para datos cliente dinámicos (provider en `components/providers/swr-provider.tsx`)
- **Swiper** para carruseles/sliders multimedia (wrapper en `components/media/media-swiper.tsx`)
- **Zod** para validación de payloads internos
- **ESLint** (flat config Next + reglas airbnb-equivalentes) + **Prettier** + **eslint-config-prettier**
- **Vitest** para tests unitarios

---

## 2. Estructura

```text
minimax-media-console/
├─ app/
│  ├─ layout.tsx                    Layout raíz con navegación + SWRProvider
│  ├─ page.tsx                      Redirige a /dashboard
│  ├─ dashboard/                    Dashboard principal
│  ├─ prompts/                      Refinador de prompts
│  ├─ image/                        Generación de imágenes
│  ├─ speech/                       TTS
│  ├─ music/                        Generación musical
│  ├─ video/                        Probe y tareas de video
│  ├─ files/                        Archivos locales generados
│  ├─ settings/                     Estado y configuración
│  └─ api/minimax/                  BFF (route handlers)
│     ├─ capabilities/
│     ├─ models/
│     ├─ usage/remains/
│     ├─ prompts/refine/
│     ├─ image/generate/
│     ├─ speech/generate/
│     ├─ music/generate/
│     ├─ video/probe/
│     ├─ video/tasks/
│     ├─ video/tasks/[id]/
│     ├─ video/tasks/[id]/download/
│     ├─ files/
│     └─ files/content/
├─ components/
│  ├─ ui/                           Componentes UI base (shadcn-style)
│  ├─ dashboard/                    Componentes del dashboard
│  ├─ media/                        Wrappers multimedia (Swiper, etc.)
│  └─ providers/                    SWRProvider y otros contextos globales
├─ hooks/
│  ├─ use-capabilities.ts           SWR: snapshot de features + probes
│  ├─ use-usage-remains.ts          SWR: último snapshot token_plan/remains
│  ├─ use-video-task.ts             SWR: polling configurable de tareas async
│  └─ use-recent-generations.ts     SWR: historial reciente
├─ lib/
│  ├─ env.ts                        Validación Zod de variables de entorno
│  ├─ db.ts                         Cliente Prisma
│  ├─ utils.ts                      cn(), formatDate(), formatCurrency()
│  ├─ minimax/
│  │  ├─ client.ts                  Cliente HTTP interno (Authorization, errores)
│  │  ├─ endpoints.ts               Catálogo de endpoints externos
│  │  ├─ models.ts                  Modelos conocidos
│  │  ├─ pricing.ts                 Pricing reference local
│  │  ├─ capabilities.ts            Feature flags y reglas de visibilidad
│  │  ├─ errors.ts                  Mapeo de códigos a MiniMaxError
│  │  ├─ error-normalize.ts         Helper para normalizar kind string
│  │  ├─ schemas.ts                 Zod schemas de requests
│  │  ├─ image.ts                   Wrapper /v1/image_generation
│  │  ├─ speech.ts                  Wrapper /v1/t2a_v2
│  │  ├─ music.ts                   Wrapper /v1/music_generation
│  │  └─ video.ts                   Wrappers /v1/video_generation
│  ├─ prompts/
│  │  ├─ templates.ts               Templates por modalidad
│  │  └─ refiner.ts                 Llamada al refiner con M3/M2.7
│  ├─ storage/
│  │  ├─ local-files.ts             Escritura/lectura segura
│  │  └─ download.ts                Descarga URL → storage
│  └─ usage/
│     ├─ estimator.ts               Estimación de costos USD
│     └─ tracker.ts                 Persistencia de Generation/UsageSnapshot/CapabilityCheck
├─ prisma/
│  ├─ schema.prisma                 Modelos: Generation, UsageSnapshot, CapabilityCheck, FeatureFlag, LocalFile, PromptTemplate
│  └─ migrations/
├─ storage/                         Outputs locales (gitignored)
│  ├─ images/   videos/   audio/   music/   uploads/   tmp/
├─ tests/                           Vitest
│  ├─ estimator.test.ts
│  ├─ errors.test.ts
│  └─ capabilities.test.ts
├─ docs/                            Documentación del proyecto (decisiones, diseño, plan, roadmap)
├─ .env.example
├─ .prettierrc.json
├─ .prettierignore
├─ components.json
├─ eslint.config.mjs
├─ next.config.ts
├─ tailwind.config.ts
├─ postcss.config.mjs
├─ tsconfig.json
├─ vitest.config.ts
└─ package.json
```

---

## 3. Requisitos

- **Node.js** ≥ 20
- **npm** ≥ 10

---

## 4. Instalación

```bash
npm install
npx prisma migrate dev --name init
npm run dev
```

La app quedará en `http://localhost:3000`.

### Configurar la API key

Crea un archivo `.env.local` (ya está en el repo base) con tu API key:

```env
MINIMAX_API_KEY="tu-api-key-aqui"
```

La aplicación detecta automáticamente la presencia de la key. No la expongas en el navegador; el BFF la inyecta solo en llamadas server-side.

---

## 5. Variables de entorno

| Variable                         | Default                                        | Descripción                            |
| -------------------------------- | ---------------------------------------------- | -------------------------------------- |
| `MINIMAX_API_KEY`                | —                                              | API key de MiniMax. **Requerida**.     |
| `MINIMAX_API_HOST`               | `https://api.minimax.io`                       | Host base de la API.                   |
| `MINIMAX_TOKEN_PLAN_REMAINS_URL` | `https://www.minimax.io/v1/token_plan/remains` | Endpoint de usage/remains.             |
| `MINIMAX_KEY_TYPE`               | `subscription`                                 | `subscription` o `pay_as_you_go`.      |
| `DATABASE_URL`                   | `file:./dev.db`                                | Ruta de SQLite.                        |
| `LOCAL_STORAGE_ROOT`             | `./storage`                                    | Carpeta para outputs multimedia.       |
| `DEFAULT_TEXT_MODEL`             | `MiniMax-M3`                                   | Modelo default para refiner.           |
| `DEFAULT_PROMPT_REFINER_MODEL`   | `MiniMax-M3`                                   | Modelo default del refiner.            |
| `ENABLE_VIDEO`                   | `probe_required`                               | `true` \| `false` \| `probe_required`. |
| `ENABLE_VOICE_CLONE`             | `false`                                        | `true` \| `false`.                     |
| `ENABLE_VOICE_DESIGN`            | `false`                                        | `true` \| `false`.                     |

> `.env.example` contiene la versión sin secretos.

---

## 6. Endpoints internos (BFF)

| Método | Ruta                                    | Descripción                                 |
| ------ | --------------------------------------- | ------------------------------------------- |
| GET    | `/api/minimax/models`                   | Valida key contra `/v1/models`.             |
| GET    | `/api/minimax/usage/remains`            | Llama token_plan/remains y guarda snapshot. |
| GET    | `/api/minimax/capabilities`             | Devuelve features y último probe.           |
| POST   | `/api/minimax/prompts/refine`           | Refina prompt con modelo de texto.          |
| POST   | `/api/minimax/image/generate`           | Genera imagen, descarga y guarda.           |
| POST   | `/api/minimax/speech/generate`          | Genera TTS, decodifica y guarda.            |
| POST   | `/api/minimax/music/generate`           | Genera música y guarda.                     |
| POST   | `/api/minimax/video/probe`              | Ejecuta probe (consume cuota).              |
| POST   | `/api/minimax/video/tasks`              | Crea tarea de video.                        |
| GET    | `/api/minimax/video/tasks/:id`          | Estado de la tarea.                         |
| POST   | `/api/minimax/video/tasks/:id/download` | Descarga por file_id.                       |
| GET    | `/api/minimax/files`                    | Lista outputs locales.                      |
| GET    | `/api/minimax/files/content?path=<rel>` | Sirve archivo desde storage.                |

---

## 7. Pantallas

- `/dashboard` — estado de la key, último usage, generaciones recientes, errores recientes, features
- `/prompts` — refinador con M3 / M2.7
- `/image` — generación con `image-01`
- `/speech` — TTS con `speech-2.8-turbo` / `speech-2.8-hd`
- `/music` — `music-2.6`
- `/video` — probe + creación de tareas con polling
- `/files` — outputs locales
- `/settings` — configuración visible (key enmascarada, storage, flags)

---

## 8. Reglas de uso

- La **API key no aparece nunca en el frontend** (ni en HTML, ni en bundle, ni en logs).
- **Video nunca se ejecuta sin probe exitoso o activación manual consciente.**
- Funciones costosas siempre piden confirmación explícita.
- Los outputs se guardan en `./storage/<purpose>/<timestamp>__<hint>.<ext>`.
- Cada request se persiste en `Generation` con status, output, error, usage y costo estimado.
- `usage/remains` se persiste en `UsageSnapshot`.

---

## 9. Códigos de error normalizados

El cliente mapea códigos conocidos (`1002`, `1004`, `1008`, `2013`, etc.) a categorías internas (`auth`, `quota`, `rate_limit`, `validation`, etc.) con mensajes accionables. Los códigos desconocidos se devuelven como `unknown` y conservan el `providerMessage` original.

---

## 10. Tests

```bash
npm test
```

Cobertura actual:

- Estimador de costos
- Parser de errores
- Reglas de visibilidad/ejecución de features

---

## 11. Scripts npm

```json
"dev": "next dev",
"build": "next build",
"start": "next start",
"lint": "eslint .",
"format": "prettier --write .",
"format:check": "prettier --check .",
"typecheck": "tsc --noEmit",
"validate": "npm run lint && npm run format:check && npm run typecheck",
"prisma:generate": "prisma generate",
"prisma:migrate": "prisma migrate dev",
"prisma:studio": "prisma studio",
"test": "vitest run",
"test:watch": "vitest"
```

`npm run validate` es el **quality gate** antes de un PR.

---

## 12. Cumplimiento vs `minimax-media-console-docs/`

| Decisión                                      | Estado          | Notas                                                                                                                           |
| --------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Next.js App Router + BFF único                | ✅              | `next 16.2.9` con `runtime = "nodejs"` en Route Handlers                                                                        |
| Tailwind CSS obligatorio                      | ✅              | `tailwind.config.ts` + `globals.css`                                                                                            |
| shadcn/ui obligatorio                         | ✅              | `components.json` + `components/ui/{badge,button,card}.tsx` escritos según convención shadcn                                    |
| ESLint                                        | ⚠️ Parcial      | Flat config con preset Next + reglas airbnb-equivalentes. Ver nota más abajo                                                    |
| Prettier                                      | ✅              | `.prettierrc.json` + scripts `format`/`format:check`                                                                            |
| `npm run validate`                            | ✅              | Quality gate definido en `package.json`                                                                                         |
| SWR provider + hooks                          | ✅              | `components/providers/swr-provider.tsx` + `hooks/{use-capabilities,use-usage-remains,use-video-task,use-recent-generations}.ts` |
| Swiper wrapper                                | ✅              | `components/media/media-swiper.tsx`                                                                                             |
| API key protegida server-side                 | ✅              | `lib/env.ts` (Zod), `lib/minimax/client.ts` (Authorization server-side)                                                         |
| SQLite + Prisma                               | ✅              | Prisma 6.19, schema compatible con `url = env("DATABASE_URL")`                                                                  |
| Validación Zod en endpoints internos          | ✅              | `lib/minimax/schemas.ts` + `safeParse` en cada route                                                                            |
| Errores normalizados                          | ✅              | `lib/minimax/errors.ts` (CODE_MAP) + `error-normalize.ts`                                                                       |
| Prompt refiner con M3 / M2.7                  | ✅              | `lib/prompts/{refiner,templates}.ts` + `app/prompts/page.tsx`                                                                   |
| Imagen, Speech, Música                        | ✅              | Wrappers en `lib/minimax/{image,speech,music}.ts`                                                                               |
| Video = `probe_required`                      | ✅              | `app/video/page.tsx` + `app/api/minimax/video/{probe,tasks}/route.ts`                                                           |
| Feature flags + capabilities                  | ✅              | `lib/minimax/capabilities.ts` + `app/api/minimax/capabilities/route.ts`                                                         |
| Historial, usage snapshots, capability checks | ✅              | Prisma models `Generation`, `UsageSnapshot`, `CapabilityCheck`                                                                  |
| Costo estimado por modalidad                  | ✅              | `lib/usage/estimator.ts` + `pricing.ts`                                                                                         |
| Storage local por carpetas                    | ✅              | `lib/storage/local-files.ts` con `path.resolve` protegido contra NFT de Turbopack                                               |
| Tests mínimos                                 | ✅              | `tests/{capabilities,errors,estimator}.test.ts` con Vitest                                                                      |
| `eslint-config-airbnb-extended`               | ⚠️ Diferido     | Ver nota                                                                                                                        |
| `prisma.config.ts` (Prisma 7)                 | ❌ No requerido | El proyecto corre en Prisma 6.19, donde `datasource.url` sigue soportado                                                        |

### Notas técnicas explícitas

- **ESLint airbnb-extended**: la documentación lo declara como estándar, pero su árbol de peer-deps aún no es estable con React 19 + Next 16 + flat config. La configuración actual parte del preset oficial de Next (que cubre React/TypeScript/JSX-A11y) y suma reglas equivalentes a airbnb (`@typescript-eslint/no-explicit-any`, `react-hooks/exhaustive-deps`, `prefer-const`, `eqeqeq`, etc.). Cuando el ecosistema madure, este archivo se reemplaza por `extends: [airbnb-extended]` sin tocar el resto.
- **Prisma 7 / `prisma.config.ts`**: la extensión de VS Code marca `datasource.url` como deprecado asumiendo Prisma 7. El proyecto usa Prisma 6.19 donde esa sintaxis sigue soportada y documentada. Migrar a Prisma 7 es un trabajo aparte que debe evaluarse cuando se decida saltar a la versión 7.x.
- **Turbopack + `process.cwd()`**: `storageRoot()` mezcla `process.cwd()` con una variable de entorno, lo que impedía a Turbopack hacer tree-shaking estático del filesystem. Se resolvió con comentarios `/* turbopackIgnore: true */` en los `path.resolve` críticos.

---

## 13. Decisiones y diseño

Las decisiones de producto, diseño técnico, alcance MVP, plan de implementación y roadmap viven en `minimax-media-console-docs/`:

- `01-decisiones-diseno.md`
- `02-diseno-tecnico-especificaciones.md`
- `03-alcance-mvp.md`
- `04-plan-implementacion.md`
- `05-roadmap.md`

---

## 14. Aviso

Esta consola es **local y personal**. La pricing reference es editable y aproximada. El billing real depende de la consola oficial de MiniMax. Las llamadas a endpoints se hacen desde el BFF; los outputs multimedia se guardan localmente; nada sale a un servicio externo fuera de MiniMax.
