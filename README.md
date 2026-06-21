# MiniMax Media Console

Consola web local para explorar y operar capacidades multimedia de MiniMax desde una sola interfaz, usando una API key propia protegida en server-side.

**Repositorio recomendado:** `minimax-media-console`  
**Tipo de proyecto:** aplicación local Next.js con BFF integrado  
**Objetivo:** generación multimedia, refinamiento de prompts, monitoreo de consumo e historial local.

---

## 1. Descripción

**MiniMax Media Console** es una aplicación web local pensada para usar modelos y recursos multimedia de MiniMax sin exponer la API key en el navegador.

La app centraliza:

- refinamiento de prompts con modelos de texto;
- generación de imágenes;
- generación de audio / text-to-speech;
- generación de música;
- generación de video, sujeto a validación real de capacidad del plan/key;
- carga y administración de archivos usados por endpoints multimedia;
- historial local de generaciones;
- estimación de costos;
- monitoreo de uso/cuota;
- feature flags por modalidad/modelo;
- probes para detectar capacidades reales de la cuenta.

La intención no es clonar la interfaz oficial de MiniMax, sino crear una consola técnica local con control, trazabilidad y seguridad.

---

## 2. Estado del proyecto

Este repositorio parte como un MVP local.

Prioridad inicial:

1. base Next.js + BFF;
2. configuración segura de API key;
3. dashboard básico;
4. prompt refining con modelos de texto;
5. imagen;
6. speech/TTS;
7. música;
8. video con validación previa mediante probe.

Video no debe habilitarse como capacidad garantizada hasta probarlo con la key real o activarlo manualmente de forma consciente.

---

## 3. Stack técnico propuesto

```txt
Next.js 15+
React 19+
TypeScript
App Router
Route Handlers como BFF
Prisma
SQLite
Zod
Tailwind CSS
TanStack Query o SWR
shadcn/ui opcional
Filesystem local para outputs multimedia
```

Para el MVP no se requiere backend separado. Next.js debe encargarse tanto del frontend como del BFF.

---

## 4. Arquitectura general

```txt
Browser
  ↓
Next.js UI
  ↓
Next.js Route Handlers / BFF
  ↓
MiniMax API

BFF
  ↓
Prisma / SQLite
  ↓
Historial, usage, capabilities, settings

BFF
  ↓
Filesystem local
  ↓
Imágenes, videos, audios, música, uploads temporales
```

Regla principal:

```txt
El navegador nunca llama directamente a MiniMax.
Toda llamada externa debe pasar por el BFF.
```

---

## 5. Funciones objetivo

### Prompt refining

Uso de modelos de texto para convertir prompts simples en instrucciones optimizadas para imagen, video, audio o música.

Modelos iniciales:

```txt
MiniMax-M3
MiniMax-M2.7
MiniMax-M2.7-highspeed
```

Modelo recomendado por defecto:

```txt
MiniMax-M3 con thinking desactivado cuando sea posible
```

M2.7 debe quedar como alternativa configurable para comparar calidad, latencia y consumo real.

### Imagen

Modelo inicial:

```txt
image-01
```

Funciones iniciales:

- text-to-image;
- image-to-image/reference image cuando aplique;
- prompt optimizer;
- historial y galería local;
- estimación de costo por imagen.

### Speech / Text-to-Speech

Modelos iniciales:

```txt
speech-2.8-turbo
speech-2.8-hd
```

Funciones iniciales:

- generar audio desde texto;
- selección de voz;
- parámetros básicos de velocidad, pitch y volumen;
- guardado local del archivo resultante;
- estimación de costo por caracteres.

### Música

Modelo inicial:

```txt
music-2.6
```

Funciones iniciales:

- generación desde prompt;
- lyrics opcionales;
- guardado local;
- historial.

### Video

Modelos candidatos:

```txt
MiniMax-Hailuo-2.3
MiniMax-Hailuo-2.3-Fast
MiniMax-Hailuo-02
```

Estado inicial recomendado:

```txt
probe_required
```

Funciones objetivo:

- text-to-video;
- image-to-video;
- consulta de task async;
- descarga local del resultado;
- historial de jobs.

---

## 6. Variables de entorno

Crear `.env.local` a partir de `.env.example`.

```env
MINIMAX_API_KEY=""
MINIMAX_API_HOST="https://api.minimax.io"
MINIMAX_TOKEN_PLAN_REMAINS_URL="https://www.minimax.io/v1/token_plan/remains"
MINIMAX_KEY_TYPE="subscription"
DATABASE_URL="file:./dev.db"
LOCAL_STORAGE_ROOT="./storage"
DEFAULT_TEXT_MODEL="MiniMax-M3"
DEFAULT_PROMPT_REFINER_MODEL="MiniMax-M3"
ENABLE_VIDEO="probe_required"
ENABLE_VOICE_CLONE="false"
ENABLE_VOICE_DESIGN="false"
```

No usar `NEXT_PUBLIC_` para la API key.

---

## 7. Estructura propuesta

```txt
minimax-media-console/
├─ app/
│  ├─ dashboard/
│  ├─ prompts/
│  ├─ image/
│  ├─ speech/
│  ├─ music/
│  ├─ video/
│  ├─ files/
│  ├─ settings/
│  └─ api/
│     └─ minimax/
│        ├─ capabilities/
│        ├─ usage/remains/
│        ├─ models/
│        ├─ prompts/refine/
│        ├─ image/generate/
│        ├─ speech/generate/
│        ├─ music/generate/
│        ├─ video/probe/
│        ├─ video/tasks/
│        └─ files/
├─ components/
├─ lib/
│  ├─ minimax/
│  ├─ usage/
│  ├─ storage/
│  ├─ db.ts
│  └─ env.ts
├─ prisma/
├─ storage/
│  ├─ images/
│  ├─ videos/
│  ├─ audio/
│  ├─ music/
│  ├─ uploads/
│  └─ tmp/
├─ docs/
├─ .env.example
├─ package.json
└─ README.md
```

---

## 8. Endpoints internos esperados

### Capacidades y uso

```txt
GET  /api/minimax/capabilities
POST /api/minimax/capabilities/probe
GET  /api/minimax/usage/remains
GET  /api/minimax/models
```

### Prompt refining

```txt
POST /api/minimax/prompts/refine
```

### Imagen

```txt
POST /api/minimax/image/generate
```

### Speech

```txt
POST /api/minimax/speech/generate
```

### Música

```txt
POST /api/minimax/music/generate
```

### Video

```txt
POST /api/minimax/video/probe
POST /api/minimax/video/tasks
GET  /api/minimax/video/tasks/:id
POST /api/minimax/video/tasks/:id/download
```

### Archivos

```txt
POST   /api/minimax/files
GET    /api/minimax/files
GET    /api/minimax/files/:id
GET    /api/minimax/files/:id/content
DELETE /api/minimax/files/:id
```

---

## 9. Instalación local esperada

Cuando el proyecto ya esté implementado:

```bash
pnpm install
cp .env.example .env.local
pnpm prisma migrate dev
pnpm dev
```

Abrir:

```txt
http://localhost:3000
```

---

## 10. Comandos esperados

```bash
pnpm dev          # iniciar app local
pnpm build        # compilar producción
pnpm start        # ejecutar build
pnpm lint         # lint
pnpm typecheck    # validación TypeScript
pnpm test         # pruebas, cuando existan
pnpm db:migrate   # migraciones Prisma
pnpm db:studio    # Prisma Studio
```

---

## 11. Seguridad

Reglas mínimas:

- la API key vive solo en `.env.local`;
- no se expone ningún secreto al frontend;
- no se loggea el header `Authorization`;
- se validan todos los payloads con Zod;
- se normalizan errores antes de mostrarlos en UI;
- se evita guardar prompts completos si el usuario decide modo privado;
- se guarda solo metadata necesaria;
- los outputs multimedia se almacenan en filesystem local;
- los probes deben advertir si pueden consumir cuota.

---

## 12. Feature flags

Cada modalidad/modelo debe tener estado propio.

Estados recomendados:

```txt
unknown
available
blocked
rate_limited
failed
disabled
probe_required
```

Video debe iniciar como `probe_required`.

Voice cloning y voice design deben iniciar deshabilitados o detrás de confirmación explícita por posible costo adicional.

---

## 13. Dashboard mínimo

El dashboard debe mostrar:

- estado de API key/configuración;
- cuota restante si `token_plan/remains` responde;
- generaciones recientes;
- errores recientes;
- costo estimado acumulado;
- capacidades disponibles/bloqueadas;
- tareas async pendientes;
- uso por modalidad.

---

## 14. Documentación del proyecto

La documentación se divide en:

```txt
docs/01-decisiones-diseno.md
docs/02-diseno-tecnico-especificaciones.md
docs/03-alcance-mvp.md
docs/04-plan-implementacion.md
docs/05-roadmap.md
```

Orden recomendado de lectura:

1. `01-decisiones-diseno.md`
2. `03-alcance-mvp.md`
3. `02-diseno-tecnico-especificaciones.md`
4. `04-plan-implementacion.md`
5. `05-roadmap.md`

---

## 15. Criterio de éxito del MVP

El MVP se considera funcional cuando permite:

- configurar API key localmente;
- consultar usage/remains;
- refinar prompts con modelo de texto;
- generar al menos una imagen;
- generar al menos un audio TTS;
- generar música si la key lo permite;
- ejecutar probe de video sin romper la app;
- guardar historial local;
- guardar outputs en filesystem;
- mostrar errores normalizados;
- estimar costo por generación;
- controlar capacidades por feature flag.

---

## 16. No objetivos iniciales

No forman parte del MVP:

- multiusuario;
- autenticación;
- despliegue SaaS público;
- pagos propios;
- backend separado;
- storage remoto S3/R2;
- colas robustas con Redis;
- edición avanzada de video;
- comparación automática entre proveedores;
- clon completo de la UI oficial de MiniMax.

---

## 17. Licencia

Pendiente de definir.

Recomendación inicial si el proyecto será personal pero público:

```txt
MIT
```

Si será privado, no es necesario definir licencia pública al inicio.
