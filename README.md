# OCR para ahorrar tokens

Aplicación local: pegas o arrastras una imagen, obtienes su texto por OCR (español e inglés), lo copias y ves cuántos tokens ahorras respecto de enviar la imagen a Claude. Las cifras son **estimaciones**.

- La imagen solo viaja del navegador a la API en tu equipo. No se guarda ni se registra.
- Instalar las dependencias requiere internet; usar la aplicación no.
- Sin base de datos ni login: es solo para uso local.

## Requisitos
Node.js 22 o superior y yarn 1.

## Cómo ejecutar
Dos terminales (PowerShell).

**API** (http://127.0.0.1:3001)
```powershell
cd api
yarn install
yarn dev
```

**Interfaz** (http://localhost:3000)
```powershell
cd front-ocr
yarn install
# Solo la primera vez: crea el archivo de entorno
Set-Content -Path .env.local -Value "NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1" -Encoding ascii
yarn dev
```

La API funciona sin archivo `.env`; las variables disponibles están en `api/.env.example`.

## Comprobaciones
| Carpeta | Comandos |
|---|---|
| `api` | `yarn typecheck` · `yarn test` · `yarn test:coverage` · `yarn build` |
| `front-ocr` | `yarn typecheck` · `yarn lint` · `yarn test` · `yarn test:coverage` · `yarn build` · `yarn build-storybook` |
| raíz | `node scripts/check-standards.mjs` |

Las pruebas de historias necesitan Chromium: `yarn playwright install chromium` (en `front-ocr`).

## Docker
`docker compose up --build` en `api/` y en `front-ocr/`.

## Documentación
Requerimiento: `requerimiento-ocr-tokens.md` · Specs: `docs/specs/` · Desviaciones: `desviaciones.md`.
