# proyecto-final-frontend

Aplicación web **Single Page Application (SPA)** construida con **Vue 3** y **Vite 8** para el monitoreo aéreo de fauna costera. Permite a biólogos e investigadores autenticar su sesión, cargar y administrar campañas de relevamiento aéreo (imágenes, trazas GPS y modelos `.pt`), visualizar detecciones georreferenciadas sobre un mapa multicapa, calibrar posiciones y ajustarlas a la línea de costa, auditar/editar cajas delimitadoras sobre un lienzo HTML5 Canvas y consultar estadísticas comparativas entre campañas.

> Manual del desarrollador del frontend. Para una vista gráfica de la arquitectura, ver [docs/frontend-architecture.md](./docs/frontend-architecture.md).

---

## Tabla de contenidos

1. [Stack tecnológico](#1-stack-tecnológico)
2. [Requisitos previos](#2-requisitos-previos)
3. [Instalación y puesta en marcha](#3-instalación-y-puesta-en-marcha)
4. [Variables de entorno y proxy](#4-variables-de-entorno-y-proxy)
5. [Scripts disponibles](#5-scripts-disponibles)
6. [Estructura del proyecto](#6-estructura-del-proyecto)
7. [Arquitectura](#7-arquitectura)
8. [Comunicación con el backend](#8-comunicación-con-el-backend)
9. [Estado y rutas](#9-estado-y-rutas)
10. [Módulos clave](#10-módulos-clave)
11. [Testing](#11-testing)
12. [Calidad de código](#12-calidad-de-código)
13. [Docker y despliegue](#13-docker-y-despliegue)
14. [Flujo de contribución](#14-flujo-de-contribución)

---

## 1. Stack tecnológico

| Área                           | Tecnologías                                                                                                                                      |
| :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core y UI**                  | Vue 3 (`^3.5.46`, Composition API / `<script setup>`), Vue Router (`^5.0.4`), Pinia (`^3.0.4`), `@vueuse/core` (`^14.3.0`), Bootstrap (`^5.3.8`) |
| **Mapas y georreferenciación** | Leaflet (`^1.9.4`, capas base Argenmap / IGN y Esri World Imagery), `exifr` (`^7.1.3`, lectura de EXIF en el navegador)                          |
| **Gráficos y edición**         | HTML5 Canvas 2D (editor de cajas delimitadoras), SVG nativo (8 formas de marcadores y gráficos de dona/barras sin librerías externas)            |
| **Comunicación**               | Axios (`^1.20.0`) con interceptor JWT (`Authorization: Bearer <token>`)                                                                          |
| **Build**                      | Vite 8 (`^8.0.8`) + `@vitejs/plugin-vue`                                                                                                         |
| **Runtime**                    | Node.js `^20.19.0 \|\| >=22.12.0`                                                                                                                |
| **Testing**                    | Vitest (`^4.1.4`), `@vue/test-utils`, `jsdom`, Playwright (`^1.59.1`)                                                                            |
| **Calidad**                    | ESLint (`^10.2.1`), Oxlint (`~1.60.0`), Prettier (`3.8.3`)                                                                                       |
| **Despliegue**                 | Docker (`vercel.json` presente solo por pruebas previas)                                                                                         |

---

## 2. Requisitos previos

- **Node.js** `^20.19.0` o `>=22.12.0` (verificar con `node -v`)
- **npm** (incluido con Node.js)
- **Backend Django** en ejecución en `http://127.0.0.1:8000` (o una URL accesible configurada vía `VITE_API_URL`)
- **Navegadores de Playwright** instalados (solo para ejecutar tests E2E)
- **Docker** (opcional, para despliegue en contenedores)

---

## 3. Instalación y puesta en marcha

```bash
git clone https://github.com/BrunoVelazquez/Proyecto-Final-Frontend.git
cd Proyecto-Final-Frontend

npm install

# Opcional: copiar variables de entorno de ejemplo
cp .env.example .env

npm run dev
```

**Verificación:** abrir la URL que imprime Vite en consola (por defecto `http://localhost:5173`) y comprobar que carga la pantalla de inicio de sesión (`LoginScreen`).

> Para iniciar sesión y consultar campañas, el backend debe estar levantado y accesible desde el proxy de desarrollo o mediante `VITE_API_URL`.

---

## 4. Variables de entorno y proxy

Vite expone al cliente únicamente las variables con prefijo `VITE_`. No se deben almacenar secretos en el frontend, ya que todo se incluye en el bundle público.

| Variable         | Obligatoria | Descripción                                                                                                     | Ejemplo (`.env.example`) |
| :--------------- | :---------: | :-------------------------------------------------------------------------------------------------------------- | :----------------------- |
| `VITE_API_URL`   |     No      | URL base de la API. Si se omite o queda vacía (`''`), las peticiones `/api/*` pasan por el proxy local de Vite. | `http://localhost:8000`  |
| `VITE_APP_TITLE` |     No      | Título de la aplicación inyectado en `index.html`.                                                              | `CoastSnap`              |

### Proxy local de desarrollo

En `vite.config.js`, las solicitudes a `/api/*` se redirigen al backend Django local para evitar problemas de CORS durante el desarrollo:

```js
// vite.config.js
server: {
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:8000',
      changeOrigin: true,
    },
  },
}
```

---

## 5. Scripts disponibles

Definidos en `package.json`:

| Comando               | Descripción                                                                                  |
| :-------------------- | :------------------------------------------------------------------------------------------- |
| `npm run dev`         | Levanta el servidor de desarrollo de Vite con HMR                                            |
| `npm run build`       | Genera el build de producción en `dist/`                                                     |
| `npm run preview`     | Sirve localmente el contenido compilado de `dist/`                                           |
| `npm run test:unit`   | Ejecuta tests unitarios con Vitest (usar `npm run test:unit -- --run` para una sola corrida) |
| `npm run test:e2e`    | Ejecuta tests end-to-end con Playwright                                                      |
| `npm run lint`        | Corre `lint:oxlint` y `lint:eslint` en secuencia con `--fix`                                 |
| `npm run lint:oxlint` | Ejecuta análisis estático con Oxlint                                                         |
| `npm run lint:eslint` | Ejecuta análisis estático con ESLint                                                         |
| `npm run format`      | Formatea el código en `src/` con Prettier                                                    |

---

## 6. Estructura del proyecto

```text
proyecto-final-frontend/
├── docs/                           # Documentación y diagramas de arquitectura (MD, HTML, PNG)
├── e2e/                            # Tests end-to-end con Playwright
├── public/                         # Archivos estáticos servidos sin procesar (favicon)
├── src/
│   ├── api/                        # Instancia de Axios + interceptor JWT (api.js, campaignsApi.js)
│   ├── assets/                     # Estilos globales (base.css, main.css) y recursos gráficos
│   ├── components/
│   │   ├── composables/            # 6 composables de dominio (useMap, useCampaign, useEditor, useTrajectory, useCoastSnap, useCategories)
│   │   ├── editor/                 # Editor de detecciones (EditorLightbox, EditorCanvas, EditorSidebar)
│   │   ├── BaseMap.vue             # Orquestador del espacio cartográfico y paneles flotantes
│   │   ├── CampaignSelector.vue    # Listado, multi-selección, refresco, carga y borrado de campañas
│   │   ├── CampaignChartsModal.vue # Gráficos estadísticos (dona y barras en SVG)
│   │   ├── FilterCard.vue          # Filtros de campañas (leyenda de formas) y categorías
│   │   ├── LoginScreen.vue         # Pantalla de autenticación JWT
│   │   ├── MarkerInfoCard.vue      # Tarjeta informativa del marcador (miniatura, coords, hora, conteo)
│   │   ├── OffsetCalibrator.vue    # Calibrador interactivo de desfase temporal GPS
│   │   └── ButtonComp.vue          # Botón reutilizable
│   ├── router/                     # Definición de rutas con Vue Router (index.js)
│   ├── stores/                     # Stores de Pinia (counter.js de plantilla)
│   ├── utils/                      # Utilidades puras (shapeUtils.js, trajectoryUtils.js) y tests (__tests__/)
│   ├── views/                      # Vistas asociadas a rutas (HomeView.vue, AboutView.vue)
│   ├── App.vue                     # Componente raíz (<router-view />)
│   └── main.js                     # Bootstrap de Vue 3, Pinia, Vue Router y Bootstrap CSS
├── .env.example                    # Plantilla de variables de entorno
├── eslint.config.js                # Configuración de ESLint
├── playwright.config.js            # Configuración de Playwright
├── vite.config.js                  # Configuración de Vite y proxy /api
├── vitest.config.js                # Configuración de Vitest (jsdom)
└── package.json                    # Dependencias y scripts
```

---

## 7. Arquitectura

![Arquitectura del Frontend](./docs/frontend-architecture.png)

La aplicación se organiza alrededor de una **máquina de estados de 3 pantallas** en `HomeView.vue` (`login` → `select` → `map`), respaldada por **6 composables de dominio**, una capa HTTP centralizada en Axios y renderizado nativo con Leaflet, HTML5 Canvas y SVG. El detalle completo de componentes y flujos se encuentra en [docs/frontend-architecture.md](./docs/frontend-architecture.md).

### Decisiones de diseño relevantes

- **Composition API con `<script setup>`** en los componentes de dominio y separación de lógica en `src/components/composables/`.
- **Sin librerías externas de gráficos:** tanto los gráficos de dona y barras (`CampaignChartsModal.vue`) como las 8 formas geométricas de marcadores (`src/utils/shapeUtils.js`) se generan con SVG nativo.
- **Editor de cajas en HTML5 Canvas 2D propio (`useEditor.js`):** ofrece control directo sobre pan/zoom, transformaciones afines entre pantalla e imagen original y una pila reversible de deshacer/rehacer de hasta 50 estados sin sobrecargar el DOM.
- **Lectura de EXIF en el navegador (`exifr`):** al cargar campañas en `useCampaign.js`, si alguna fotografía no trae marca de tiempo en sus propiedades, se lee el encabezado EXIF (`DateTimeOriginal`) directamente desde la imagen para habilitar la sincronización GPS.

---

## 8. Comunicación con el backend

- **Cliente HTTP:** instancia compartida de Axios en `src/api/api.js` (`timeout: 15000 ms`, `baseURL: import.meta.env.VITE_API_URL ?? ''`).
- **Interceptor de request:** lee `token` desde `localStorage` y adjunta `Authorization: Bearer <token>` en todas las solicitudes excepto `/auth/login/`.
- **Interceptor de response:** actualmente no hay refresh automático de token ni redirección global en `401`; los errores se manejan localmente en cada componente/composable.
- **Procesamiento asíncrono:** `POST /api/campaigns/` responde `202 Accepted` con estado `processing`. El usuario puede actualizar el estado de la lista en cualquier momento con el botón **Actualizar** de `CampaignSelector.vue` (`GET /api/campaigns/`).

### Endpoints consumidos

| Método   | Ruta                          | Uso en el frontend                                                                                       |
| :------- | :---------------------------- | :------------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/auth/login/`            | Autenticación y obtención de token JWT (`LoginScreen.vue`)                                               |
| `GET`    | `/api/campaigns/`             | Listado y refresco de campañas (`campaignsApi.js`)                                                       |
| `POST`   | `/api/campaigns/`             | Creación y subida multipart de imágenes, log GPS y modelo `.pt` (`CampaignSelector.vue`)                 |
| `POST`   | `/api/campaigns/mock/`        | Creación de campaña de prueba con datos estáticos (`CampaignSelector.vue`)                               |
| `GET`    | `/api/campaigns/:id/`         | Detalle GeoJSON (`FeatureCollection`) para mapa y gráficos (`useCampaign.js`, `CampaignChartsModal.vue`) |
| `DELETE` | `/api/campaigns/:id/`         | Eliminación lógica (_soft delete_) de campañas `completed` o `error` (`campaignsApi.js`)                 |
| `GET`    | `/api/images/:name/`          | Descarga de fotografía original o miniatura (`?res=orig\|thumb`)                                         |
| `PUT`    | `/api/images/:id/detections/` | Reemplazo masivo de detecciones al guardar desde el editor (`useCampaign.js`)                            |
| `PUT`    | `/api/images/:id/location/`   | Persistencia de coordenadas tras calibración GPS, ajuste a costa o reubicación manual                    |
| `POST`   | `/api/overpass/`              | Proxy del backend hacia OpenStreetMap Overpass para obtener líneas de costa (`useCoastSnap.js`)          |

---

## 9. Estado y rutas

### Gestión de estado

Pinia está registrado en `src/main.js` (actualmente solo contiene el store de plantilla `src/stores/counter.js`). El estado real de la aplicación se administra mediante:

- **Sesión:** `token` y `user` persistidos en `localStorage`.
- **Navegación principal:** máquina de estados `screen` (`'login' | 'select' | 'map'`) en `src/views/HomeView.vue`.
- **Estado de dominio:** refs reactivos encapsulados en los composables de `src/components/composables/` (`useCampaign`, `useCategories`, `useEditor`, `useMap`, `useTrajectory`, `useCoastSnap`).

### Rutas (`src/router/index.js`)

| Ruta     | Vista           | Descripción                                                                                                                         |
| :------- | :-------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `/`      | `HomeView.vue`  | Punto de entrada principal; controla las vistas `LoginScreen`, `CampaignSelector` y `BaseMap` según el estado de sesión y selección |
| `/about` | `AboutView.vue` | Vista secundaria con carga diferida (_lazy-loaded_)                                                                                 |

---

## 10. Módulos clave

### Centro y selector de campañas (`CampaignSelector.vue`)

- Listado de campañas con título, estado, modelo utilizado, cantidad de imágenes, fecha y descripción.
- **Multi-selección** para cargar una o varias campañas simultáneamente en el mapa.
- Botón **Actualizar** en la cabecera para refrescar la lista sin perder la selección vigente.
- Modal de **carga de nueva campaña** (_drag-and-drop_) con soporte para imágenes (`.jpg`, `.jpeg`, `.png`, `.webp`), log GPS opcional (`.txt`), modelo personalizado opcional (`.pt`, hasta 200 MB) y barra de progreso en tiempo real.
- **Eliminación de campañas** (`DELETE /api/campaigns/:id/`) con modal de confirmación, bloqueada automáticamente para campañas en estado `processing`.

### Mapa y georreferenciación asistida (`BaseMap.vue`, `useMap.js`, `useCampaign.js`, `useTrajectory.js`, `useCoastSnap.js`)

- Mapa interactivo con **Leaflet** y selector de capas base (**Argenmap / IGN** y **Esri World Imagery**).
- **Simbología multicapa:** 8 formas geométricas SVG (`círculo`, `cuadrado`, `triángulo`, `rombo`, `triángulo invertido`, `pentágono`, `estrella` y `cruz` en `shapeUtils.js`) con marcadores concéntricos escalados según la abundancia por especie ($R_i = \min(30, \max(8, \sqrt{C_i} \cdot 4.5))$).
- **Tarjeta informativa (`MarkerInfoCard.vue`):** muestra miniatura, coordenadas (`Lat, Lon`), hora de registro, total y desglose por categoría, y acciones para reubicar o editar detecciones.
- **Calibración de desfase GPS (`OffsetCalibrator.vue`):** carga un archivo `.txt`/`.csv` en el cliente, dibuja la trayectoria como polilínea y ajusta el corrimiento temporal en un rango de ±1200 s antes de persistir las nuevas coordenadas.
- **Ajuste a línea de costa (`useCoastSnap.js`):** consulta geometrías costeras de OpenStreetMap vía `/api/overpass/`, proyecta cada marcador al segmento más cercano y muestra una previsualización con opción de confirmar o cancelar.
- **Imágenes sin GPS y reubicación manual:** panel dedicado para ubicar en el mapa fotografías sin coordenadas y soporte para mover marcadores existentes.

### Editor de cajas delimitadoras (`src/components/editor/`, `useEditor.js`)

- Renderizado sobre **HTML5 Canvas 2D** a resolución nativa con pan, zoom y transformaciones afines.
- Selección, dibujo, desplazamiento, redimensionamiento, reclasificación y eliminación de cajas delimitadoras.
- Control de visibilidad global, por categoría y por caja individual.
- **Historial reversible** (`Deshacer` / `Rehacer` con `Ctrl+Z` / `Ctrl+Y`) acotado a **50 estados**.
- Al guardar (**Actualizar**), actualiza el GeoJSON en memoria, recalcula conteos/marcadores y persiste el estado completo mediante `PUT /api/images/:id/detections/`.

### Gráficos estadísticos (`CampaignChartsModal.vue`)

- Gráfico de **dona** (proporciones por especie) y gráfico de **barras** (conmutable entre vista por categoría y comparativa entre campañas), construidos en SVG nativo a partir de `GET /api/campaigns/:id/`.

---

## 11. Testing

```bash
# Tests unitarios (Vitest + @vue/test-utils + jsdom)
npm run test:unit -- --run

# Tests E2E (Playwright)
npx playwright install   # solo la primera vez
npm run test:e2e
```

- **Unitarios:** ubicados junto a sus módulos (por ejemplo, `src/utils/__tests__/shapeUtils.spec.js`, que valida las 8 formas SVG, el ciclo módulo 8 y el ajuste de trazo en íconos pequeños).
- **E2E:** configurados en `playwright.config.js` con especificaciones en `e2e/`. Las interacciones visuales de Leaflet y HTML5 Canvas son más adecuadas para E2E debido a las limitaciones de `jsdom`.

---

## 12. Calidad de código

- **ESLint + Oxlint:** análisis estático combinado mediante `npm run lint`.
- **Prettier (`3.8.3`):** formateo consistente de `src/` mediante `npm run format` (configurado en `.prettierrc.json`).
- **Recomendación:** ejecutar `npm run lint` y `npm run test:unit -- --run` antes de cada commit.

---

## 13. Docker y despliegue

El cliente web está pensado para ejecutarse en un contenedor independiente junto al contenedor del backend Django (orquestados con Docker):

```bash
docker build -t proyecto-final-frontend .
docker run -p 8080:80 proyecto-final-frontend
```

Consideraciones para el servidor web dentro del contenedor (por ejemplo, Nginx sirviendo `dist/`):

- Configurar el _fallback_ de SPA para redirigir rutas desconocidas a `/index.html` (requerido por Vue Router en modo `history`).
- Redirigir el prefijo `/api/` hacia el servicio del backend Django en la red interna de contenedores.

> `vercel.json` se conserva únicamente como remanente de pruebas previas y no forma parte del esquema de despliegue en contenedores.

---

## 14. Flujo de contribución

1. Crear una rama descriptiva a partir de la rama principal de desarrollo (`Vue`).
2. Implementar los cambios siguiendo el estilo de `<script setup>` y composables del proyecto.
3. Verificar localmente antes de abrir un Pull Request:
   ```bash
   npm run lint
   npm run test:unit -- --run
   npm run build
   ```
4. Mantener sincronizada la documentación en `README.md` y `docs/frontend-architecture.md` si se agregan endpoints, vistas o módulos nuevos.
