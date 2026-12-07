# Informe consolidado de pruebas — ACTIVATE Uniempresarial

| | |
|---|---|
| **Proyecto** | ACTIVATE · plataforma de pausas activas (web + Android) |
| **Asignaturas** | Electiva II (Apps Móviles Híbridas) · Despliegues Continuos |
| **Fecha de ejecución** | 7 de diciembre de 2026 |
| **Versión probada** | rama `main` (merge #7, release v1.0.1) + rama `feature/pruebas-documentacion` |
| **Entorno** | Windows 11 · Docker Desktop (stack `docker compose`) · GitHub Actions (ubuntu-latest) |

## 1. Resumen ejecutivo

| Tipo de prueba | Herramienta | Casos | Resultado | Dónde corre |
|---|---|---:|---|---|
| Unitarias + integración backend | Vitest 5 + Supertest | 87 | ✅ 87/87 | Local y CI |
| Contrato de API | Postman + Newman | 1 suite (13 peticiones, 25 aserciones) | ✅ | Local y CI |
| Unitarias frontend | Karma + Jasmine (Chrome headless) | 65 | ✅ 65/65 · cobertura 68,9 % líneas | Local y CI |
| Funcionales E2E (navegador) | Cypress 16 | 15 | ✅ 15/15 | Local contra Docker |
| Rendimiento / carga / estrés | k6 (Grafana) | 3 escenarios · 7 umbrales | ✅ 7/7 umbrales · 0 % errores en 50 997 peticiones | Local contra Docker |
| **Total automatizado** | | **168 casos + 3 escenarios de carga** | **✅ 100 % aprobado** | |

**Conclusión:** la aplicación cumple sus criterios funcionales y no funcionales en el entorno
contenedorizado. Las pruebas encontraron **2 hallazgos de diseño** (borrado lógico de áreas no
indicado en la interfaz y limitador global por IP con riesgo detrás de NAT) y **6 defectos de
integración** que ya se corrigieron (ver §8).

## 2. Alcance y estrategia

```
                 ▲  E2E Cypress (15)                — flujos reales en el navegador
                ▲▲▲ Contrato API Newman + E2E HTTP  — endpoints, permisos, códigos
              ▲▲▲▲▲ Unitarias backend (Vitest)      — servicios, validaciones, IA, QR
            ▲▲▲▲▲▲▲ Unitarias frontend (Karma)      — servicios, guard, interceptor, UI
   ─────────────────────────────────────────────────────────────────────────────
   Transversal: k6 (rendimiento, estrés, rate limiting) · GitHub Actions (CI en cada push/PR)
```

| Riesgo | Cómo se cubre |
|---|---|
| Autenticación y sesión (JWT, expiración, cierre de sesión) | Karma (AuthService, guard, interceptor) · Cypress (login, logout, rutas protegidas) · Vitest E2E |
| Control de acceso por rol (RBAC) | Vitest E2E (403 por permiso) · Cypress (trabajador no entra a `/admin`, analítica 403) |
| CRUD de catálogos (áreas, rutinas, usuarios) | Vitest E2E · Newman · Cypress (área con confirmación) |
| Validación de formularios | Karma (LoginComponent) · Cypress (botón deshabilitado y mensajes) |
| Integraciones externas (Gemini, Firebase, QR) | Vitest con dobles de prueba (`ai.service`, `firebase-login`, `qr.service`) |
| Rendimiento bajo concurrencia | k6 carga 50 VU y pico 100 VU |
| Abuso / fuerza bruta | k6 `limite_login` (429 tras 10 intentos) |
| Diseño adaptable (móvil) | Cypress con viewport `iphone-x` |

## 3. Pruebas unitarias e integración del backend (Vitest + Newman)

**Comando:** `cd backend && npm test` (requiere PostgreSQL y Redis; en CI se levantan como *services*).
**Evidencia CI:** [run 47862237646](https://github.com/stevendevcoder/activateuniempresarial/actions/runs/47862237646) — `Test Files 8 passed (8) · Tests 88 passed (88) · 11,88 s`.

| Archivo | Casos | Qué verifica |
|---|---:|---|
| `tests/e2e.spec.ts` | 63 | API completa con Supertest: login, `/me`, usuarios, roles, áreas, rutinas, cronogramas, pausas, analítica, privacidad, permisos (401/403), validaciones Joi (400) |
| `tests/ai.service.spec.ts` | 7 | Recomendador: prompt, parseo de la respuesta de Gemini, *fallback* por reglas, caché |
| `tests/ai.e2e.spec.ts` | 4 | `POST /api/ai/recommendation` de punta a punta (permisos, respuesta) |
| `tests/firebase-login.spec.ts` | 5 | Verificación del ID token de Google y alta/vinculación del usuario |
| `tests/firebase.e2e.spec.ts` | 2 | `POST /api/login/firebase` (token inválido, usuario no permitido) |
| `tests/qr.service.spec.ts` | 3 | Generación del código QR de una rutina |
| `tests/qr.e2e.spec.ts` | 3 | `GET /api/qr/routine/:id` |
| `tests/postman.spec.ts` | 1 | Ejecuta con Newman la colección `pausas-activas.postman_collection.json` (13 peticiones, 25 aserciones `pm.test`) |
| **Total** | **88** | **✅ 88/88** |

## 4. Pruebas unitarias del frontend (Karma + Jasmine)

**Comando:** `cd frontend && npm run test:ci` (Chrome headless, aleatorio, con cobertura).
**Configuración nueva:** `angular.json` (target `test`), `karma.conf.js`, `tsconfig.spec.json`,
utilidades en `src/testing/test-helpers.ts` (JWT falso, sesión sembrada).

| Archivo | Casos | Qué verifica |
|---|---:|---|
| `core/utils.spec.ts` | 15 | Formateo de fechas/duraciones, iniciales, mensajes de error de la API |
| `pages/login/login.component.spec.ts` | 14 | Validaciones, mostrar/ocultar contraseña, login correcto/incorrecto, estado del servicio (`/api/health`), login con Google |
| `core/services/auth.service.spec.ts` | 12 | Login, `/me`, persistencia en `localStorage`, expiración del JWT, permisos, logout (olvida el dispositivo push) |
| `core/interceptors/auth.interceptor.spec.ts` | 6 | Agrega `Authorization: Bearer`, no lo agrega a URLs externas, 401 → cierra sesión |
| `core/services/api-services.spec.ts` | 6 | `AiService` y `AnalyticsService` (URLs, parámetros, descargas) |
| `core/services/dialog.service.spec.ts` | 5 | Diálogo de confirmación (aceptar, cancelar, peligro) |
| `core/guards/auth.guard.spec.ts` | 4 | Redirección a `/login`, acceso por rol, sesión expirada |
| `shared/avatar.component.spec.ts` | 3 | Foto o iniciales, colores |
| **Total** | **65** | **✅ 65/65** |

**Cobertura** (`frontend/coverage/activate/index.html`):

| Sentencias | Ramas | Funciones | Líneas |
|---:|---:|---:|---:|
| 68,35 % | 65,35 % | 68,86 % | 68,89 % |

La cobertura se concentra en la capa `core/` (sesión, seguridad, HTTP), que es la que usan todas
las pantallas. Las páginas del panel se validan con Cypress.

## 5. Pruebas funcionales E2E (Cypress)

Se eligió **Cypress** (en lugar de Selenium) porque corre en el mismo proceso que la app, espera
automáticamente a la red y al DOM, y permite interceptar peticiones (`cy.intercept`) para
comprobar los códigos HTTP reales.

**Comando:** con el stack arriba (`docker compose up -d`), `cd frontend && npm run e2e`.
Credenciales: `cypress.env.json` (ignorado por git) o variables `CYPRESS_ADMIN_EMAIL` / `CYPRESS_ADMIN_PASSWORD`.

| Spec | Caso | Resultado |
|---|---|:---:|
| `01-login.cy.ts` | Muestra la presentación y el estado real del servicio | ✅ |
| | Valida el formulario y no deja enviarlo con datos inválidos | ✅ |
| | Permite mostrar y ocultar la contraseña | ✅ |
| | Rechaza credenciales inválidas con un mensaje claro (401) | ✅ |
| | Redirige al login al entrar a rutas privadas sin sesión | ✅ |
| | Enlaza la recuperación de contraseña | ✅ |
| | Se adapta a la pantalla de un teléfono (iPhone X) | ✅ |
| `02-admin.cy.ts` | Inicia sesión por la interfaz y llega al panel administrativo | ✅ |
| | Navega entre las secciones del menú principal | ✅ |
| | Crea, consulta (buscador) y elimina un área con diálogo de confirmación | ✅ |
| | Cierra la sesión y vuelve a proteger el panel | ✅ |
| `03-trabajador.cy.ts` | Entra a su portal y lo saluda por su nombre | ✅ |
| | Consulta sus rutinas, su jornada y su perfil | ✅ |
| | No puede entrar al panel del administrador | ✅ |
| | El backend le niega la analítica global (403, control por rol) | ✅ |

```
  ✔  01-login.cy.ts        00:50    7    7   -   -   -
  ✔  02-admin.cy.ts        00:07    4    4   -   -   -
  ✔  03-trabajador.cy.ts   00:08    4    4   -   -   -
  ✔  All specs passed!     01:07   15   15   -   -   -
```

Los datos que crean las pruebas (un área y un trabajador con sello de tiempo) no interfieren con
los datos de demostración.

## 6. Pruebas de rendimiento (k6)

**Script:** `tests/performance/k6-carga.js` · **Resultados:** `tests/performance/results/`
(`k6-output.txt`, `summary.json`).

```powershell
docker run --rm --network activateuniempresarial_default -v "${PWD}/tests/performance:/scripts" grafana/k6 run -e BASE_URL=http://backend:3000 -e WEB_URL=http://frontend -e ADMIN_EMAIL=<correo> -e ADMIN_PASSWORD=<clave> --summary-export=/scripts/results/summary.json /scripts/k6-carga.js
```

### 6.1 Escenarios

| Escenario | Perfil | Qué hace cada iteración |
|---|---|---|
| `carga_lectura` | Rampa 0 → 25 VU (30 s) · 25 VU (1 min) · → 50 VU (30 s) · 50 VU (1 min) · → 0 | 6 GET autenticados en paralelo (`/health`, `/me`, `/areas`, `/routines`, `/analytics/summary`, `/schedules`) + `index.html` por Nginx, y 1 s de pausa |
| `pico` | 0 → 100 VU en 10 s · 100 VU durante 30 s · → 0 | Igual que el anterior (prueba de estrés) |
| `limite_login` | 1 VU, 15 intentos seguidos de login fallido desde la misma IP | Comprueba que el *rate limiting* responde 429 |

Cada usuario virtual envía su propia cabecera `X-Forwarded-For` para simular personas distintas
(el backend confía en un proxy, `TRUST_PROXY=1`).

### 6.2 Resultados

| Métrica | Valor |
|---|---|
| Peticiones totales | **50 997** (188 req/s promedio) |
| Iteraciones | 7 284 |
| Peticiones fallidas | **0,00 %** |
| Checks | **100 %** (50 982 / 50 982) |
| Latencia global | promedio 264 ms · mediana 228 ms · p90 609 ms · p95 754 ms · máx. 1,11 s |
| Latencia `carga_lectura` (≤ 50 VU) | **p95 447 ms · p99 632 ms** |
| Latencia `pico` (100 VU) | promedio 402 ms · **p95 891 ms** · máx. 1,11 s |
| Rate limiting | 10 respuestas 401 y luego **5 respuestas 429** |
| Datos | 166 MB recibidos · 18 MB enviados |

| Umbral (criterio de aceptación) | Obtenido | |
|---|---|:---:|
| Errores HTTP en carga < 1 % | 0,00 % | ✅ |
| p95 en carga < 800 ms | 447 ms | ✅ |
| p99 en carga < 1 500 ms | 632 ms | ✅ |
| p95 en pico (100 VU) < 2 000 ms | 891 ms | ✅ |
| Errores de la API < 1 % | 0,00 % | ✅ |
| Checks > 99 % | 100 % | ✅ |
| El login abusivo recibe al menos un 429 | 5 | ✅ |

### 6.3 Interpretación

- Con 50 usuarios simultáneos (más de lo que tendrá un área de la universidad a la misma hora)
  el 95 % de las respuestas tarda menos de medio segundo.
- Al duplicar la carga (100 VU) la latencia p95 sube a ~0,9 s sin errores: el sistema **se degrada
  de forma gradual y no se cae**. El cuello de botella es el endpoint de analítica (agregaciones en
  PostgreSQL), que se puede cachear en Redis si crece la base.
- Todo corrió en un solo portátil con los 4 contenedores, así que los números son un piso
  conservador para un servidor dedicado.

## 7. Integración continua

| Workflow | Job | Pruebas que ejecuta |
|---|---|---|
| `ci.yml` | backend | `tsc` + Vitest + Newman con Postgres 16 y Redis 7 como *services* |
| `ci.yml` | frontend | **Karma headless con cobertura (nuevo)** + build de producción |
| `ci.yml` | android | `cap sync` + `assembleDebug` (si compila, la app híbrida es válida) |
| `cd.yml` | docker-images / android-release / deploy | Solo corre si el CI de `main` terminó en verde |

Cypress y k6 se ejecutan contra el stack de Docker (necesitan la aplicación completa levantada) y
se documentan en este informe.

## 8. Hallazgos y defectos

### 8.1 Defectos encontrados y corregidos

| # | Defecto | Cómo se detectó | Corrección |
|---|---|---|---|
| D1 | `main` tenía marcadores de conflicto (`<<<<<<<`) sin resolver | Build del CI | Se resolvió con la versión correcta de cada archivo |
| D2 | La rama de integración importaba `pausa-stream.service.ts` y `me-stream.routes.ts`, que no existían | `tsc` en el CI | Se retiró el SSE y se conservaron las notificaciones push |
| D3 | `FRONTEND_URL` declarada dos veces en la validación de entorno | Revisión + Vitest | Se dejó una sola definición |
| D4 | El build de producción fallaba: faltaba `firebase` en `environment.prod.ts` | Job *frontend* del CI | Se agregó la configuración pública de Firebase |
| D5 | YAML inválido en `cd.yml` (`: ` dentro de un `sed`) | GitHub rechazó el workflow | Se movió a un bloque `run: \|` |
| D6 | El frontend no tenía pruebas unitarias configuradas (`ng test` no existía) | Revisión de requisitos | Karma + Jasmine, 65 pruebas y job en el CI |

### 8.2 Observaciones (no bloquean la entrega)

| # | Observación | Evidencia | Recomendación |
|---|---|---|---|
| O1 | **Eliminar un área es un borrado lógico** (queda "Inactiva"), pero el diálogo dice "Esta acción no se puede deshacer" | Cypress `02-admin`: la tarjeta sigue visible con estado *Inactiva* | Cambiar el texto a "Desactivar área" u ocultar las inactivas por defecto |
| O2 | El limitador global es de **200 peticiones / 15 min por IP**. En la universidad todo el campus puede salir a internet con la misma IP pública (NAT), y entonces bastarían unos pocos usuarios para bloquear a todos | 205 peticiones a `/api/health` desde una misma IP: 200 respuestas 200 y luego 5 respuestas 429. Por eso k6 simula una IP por usuario | Limitar por usuario autenticado (`keyGenerator` con el `sub` del JWT) y dejar el límite por IP solo para `/login` |
| O3 | La política de contraseñas exige letras y números pero **rechaza símbolos** (`Cy-123` → 400) | Cypress `03-trabajador` (primer intento) | Permitir símbolos y exigir una longitud mínima de 8 |
| O4 | Cypress usa Electron, que será retirado | Aviso en la consola de Cypress | Ejecutar con `--browser chrome` |

## 9. Cómo reproducir todo

```powershell
# 1. Levantar la aplicación
docker compose up -d
# 2. Backend (Node 22)
cd backend; npm ci; npm test; cd ..
# 3. Frontend unitarias
cd frontend; npm ci; npm run test:ci
# 4. Funcionales
npm run e2e; cd ..
# 5. Rendimiento (ver §6)
```

> Si se repiten las pruebas muchas veces seguidas, el limitador de login (10 intentos / 15 min)
> puede bloquear la IP local: `docker compose restart backend` reinicia los contadores.

## 10. Anexos

- Arquitectura y diagramas: [`docs/arquitectura/ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md)
- Script de carga: [`tests/performance/k6-carga.js`](../../tests/performance/k6-carga.js)
- Salida completa de k6: [`tests/performance/results/k6-output.txt`](../../tests/performance/results/k6-output.txt)
- Specs de Cypress: [`frontend/cypress/e2e/`](../../frontend/cypress/e2e/)
- Colección Postman: [`backend/tests/postman/`](../../backend/tests/postman/)
