# OCR para ahorrar tokens

Aplicación local: pegas o arrastras una imagen, obtienes su texto por **OCR local** (español e inglés), lo copias y ves cuántos tokens ahorras respecto de enviar la imagen a Claude. De forma opcional, puedes usar una **mini IA externa** (MiniMax) para ordenar el texto en Markdown o describir gráficos, fotos y diagramas, manteniendo hasta tres versiones por imagen (**OCR**, **Mejorado**, **Descripción**) y viendo el consumo de la IA separado del ahorro. Las cifras de ahorro son **estimaciones**.

## Privacidad y alcance
- **Con la IA apagada (sin `MINIMAX_API_KEY`):** la imagen solo viaja del navegador a la API en tu equipo (`127.0.0.1:3001`), usar la aplicación no requiere internet y los botones de IA aparecen deshabilitados con un aviso.
- **Con la IA activa:** el OCR sigue siendo 100 % local, pero al pulsar explícitamente **«Mejorar texto (IA externa)»** o **«Describir imagen (IA externa)»**, el texto o la imagen **salen del equipo** desde el backend hacia el servicio de MiniMax configurado. La interfaz indica siempre cuándo se usó la IA externa.
- La aplicación **no guarda en disco ni registra en logs** imágenes, nombres de archivo, textos ni descripciones.
- La API escucha solo en `127.0.0.1` (también en Docker), sin base de datos ni login: es solo para uso local.

## Requisitos
Node.js 22 o superior y yarn 1.

## Cómo ejecutar
Dos terminales.

**API** (`http://127.0.0.1:3001`)
```bash
cd api
yarn install
yarn dev
```

**Interfaz** (`http://localhost:3000`)
```bash
cd front-ocr
yarn install
# Solo la primera vez:
echo "NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1" > .env.local
yarn dev
```

La API arranca sin archivo `.env` (con la IA deshabilitada). Para probar los controles de IA en desarrollo local sin clave real puedes usar `AI_MODE=mock` (`AI_MODE=mock` está bloqueado en `NODE_ENV=production`).

## Variables de entorno de la API (`api/.env.example`)
Nunca escribas claves reales en el repositorio ni en `front-ocr`.

| Variable | Por defecto | Descripción |
|---|---|---|
| `NODE_ENV` | `development` | Entorno (`development`, `test`, `production`) |
| `API_NAME` / `API_HOST` / `API_PORT` / `API_VERSION` | `api` / `127.0.0.1` / `3001` / `v1` | Identidad y escucha exclusiva en `127.0.0.1` |
| `OCR_TIMEOUT_MS` | `60000` | Tiempo máximo del OCR local (ms) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Origen permitido del front (nunca `*`) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` | `900000` / `100` | Límite general de solicitudes |
| `MINIMAX_API_KEY` | *(opcional, vacía)* | API key de MiniMax. Sin ella, la IA queda deshabilitada |
| `MINIMAX_MODEL` | `MiniMax-M3.1-Flash` | Modelo de MiniMax |
| `MINIMAX_BASE_URL` | `https://api.minimax.io/anthropic` | URL base compatible con Anthropic (global o China) |
| `AI_MODE` | `auto` | `auto` (live si hay clave), `mock` (simulado, bloqueado en producción) o `disabled` |
| `AI_TIMEOUT_MS` | `60000` | Tiempo máximo de llamadas de IA (ms, `[por confirmar]`) |
| `AI_RATE_LIMIT_WINDOW_MS` / `AI_RATE_LIMIT_MAX_REQUESTS` | `60000` / `10` | Límite de solicitudes de IA por minuto (`[por confirmar]`) |
| `AI_MAX_TEXT_CHARS` | `50000` | Largo máximo de texto enviado a «Mejorar texto» (`[por confirmar]`) |
| `AI_MAX_IMAGE_EDGE` | `2048` | Lado mayor (px) al preparar imagen en color para describir (`[por confirmar]`) |
| `AI_MAX_OUTPUT_TOKENS` | `4096` | Límite de tokens de salida solicitados al modelo |

## Comprobaciones
| Carpeta | Comandos |
|---|---|
| `api` | `yarn typecheck` · `yarn test` · `yarn test:coverage` · `yarn build` |
| `front-ocr` | `yarn typecheck` · `yarn lint` · `yarn test` · `yarn test:coverage` · `yarn build` · `yarn build-storybook` |
| raíz | `node scripts/check-standards.mjs` |

Las pruebas de historias necesitan Chromium: `yarn playwright install chromium` (en `front-ocr`).

## Docker
`docker compose up --build` en `api/` (usa `network_mode: host` con `API_HOST=127.0.0.1` en Linux) y en `front-ocr/`. Como `api/Dockerfile` fija `NODE_ENV=production`, `AI_MODE=mock` abortará el arranque si se intenta usar en el contenedor.

## Documentación
Requerimiento v1.2: `docs/specs/requerimiento-ocr-tokens.md` · Specs: `docs/specs/` · Legado: `docs/legacy/` · Desviaciones: `desviaciones.md`.
