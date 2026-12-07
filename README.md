# Pausas Activas

Aplicación web y móvil para la gestión de pausas activas en entornos laborales. Programa recordatorios automáticos, guía rutinas de estiramiento y movilidad, y mide el cumplimiento por trabajador y por área.

Proyecto académico — Uniempresarial, promoción 16B.

---

## Qué hace

**Trabajador**
- Consulta sus pausas programadas del día
- Recibe notificaciones en la hora configurada
- Ejecuta rutinas guiadas de estiramiento, movilidad, salud visual y respiración
- Activa el modo "No molestar" mientras dura la pausa
- Revisa su historial de cumplimiento

**Administrador**
- Gestiona trabajadores, áreas y jornadas laborales
- Configura los horarios de las pausas
- Monitorea el cumplimiento con dashboards
- Genera reportes filtrados por trabajador, área y fecha

---

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 19 + Tailwind CSS v4 |
| Móvil | Ionic + Capacitor 8 (Android) |
| Backend | Node.js 20 + Express 5 + TypeORM |
| Base de datos | PostgreSQL 16 |
| Autenticación | JWT + bcrypt |
| Entorno local | Docker Compose (opcional) |

---

## Estructura

```
pausas-activas/
├── db/                  Scripts SQL (esquema y datos de prueba)
│   ├── 01_schema.sql
│   └── 02_seed.sql
├── backend/             API REST
│   └── src/
│       ├── config/      Conexión BD, bootstrap, permisos, media, logger
│       ├── middlewares/  JWT, RBAC, rate-limit, errores
│       ├── utils/       Helpers (parsePositiveInt, etc.)
│       └── modules/     auth, areas, roles, media, routine-types, routines,
│                        pausas, analytics, portal
├── frontend/            Aplicación Angular standalone + Tailwind v4
├── docs/                Documentación del proyecto
├── docker-compose.yml
└── README.md
```

Cada módulo del backend sigue arquitectura en capas: `routes` → `controller` → `service` → `repository`.

---

## Requisitos previos

- Node.js 22 o superior para el backend (Vitest 5 requiere Node 22)
- Docker Desktop (o PostgreSQL 16 instalado localmente)
- Angular CLI: `npm install -g @angular/cli`

---

## Puesta en marcha

### Docker Compose

La forma recomendada de ejecutar el sistema completo es con Docker Desktop:

```bash
copy .env.docker.example .env
docker compose up --build
```

Para activar las notificaciones push, genera una vez las claves VAPID y pega los tres valores en el archivo local `.env` antes de levantar o reconstruir el servicio. Estas claves identifican a la aplicación; no se versionan ni se comparten con el frontend.

```bash
npx web-push generate-vapid-keys
docker compose up -d --build backend frontend
```

Luego inicia sesión en `http://localhost:8080` y acepta el permiso del navegador al elegir **Activar**. En `localhost`, Chrome y Edge permiten el uso de service workers necesario para esta función.

La aplicación queda disponible en `http://localhost:8080`. El frontend (Nginx) es el único componente público; redirige `/api` a la API Node.js, y PostgreSQL permanece accesible para desarrollo en el puerto definido por `POSTGRES_PORT` (por defecto, `5433`).

Para abrir pgAdmin de forma opcional:

```bash
docker compose --profile tools up -d pgadmin
```

No se deben versionar las claves de `.env`. Para detener los servicios sin borrar la información de PostgreSQL: `docker compose down`.

### Android con Capacitor

El proyecto Android se encuentra en `frontend/android` e integra los plugins oficiales de cámara y geolocalización. Para compilar un APK de desarrollo:

```bash
cd frontend
npm run build:mobile
npx cap sync android
cd android
gradlew.bat assembleDebug
```

El APK se genera en `frontend/android/app/build/outputs/apk/debug/app-debug.apk`. Se requiere Android Studio (SDK y JDK); no se versionan `android/local.properties`, APKs ni claves de firma.

### 1. Clonar

```bash
git clone https://github.com/USUARIO/pausas-activas.git
cd pausas-activas
```

### 2. Base de datos

```bash
docker compose up -d
```

Los scripts de `db/` se ejecutan automáticamente la primera vez. Para verificar:

```bash
docker exec -it pausas_db psql -U pausas_admin -d pausas_activas -c "\dt"
```

pgAdmin queda disponible en `http://localhost:5050`.

### 3. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Genera el secreto JWT y pégalo en el `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```bash
npm run dev
```

La API queda en `http://localhost:3000`. Verifica con `curl http://localhost:3000/api/health`.

### 4. Frontend

```bash
cd frontend
npm install
ng serve
```

Disponible en `http://localhost:4200`. Las llamadas a `/api` se proxean al backend automáticamente.

---

## Migraciones (producción)

```bash
# Generar migración a partir de los cambios en las entidades
npm run migration:generate

# Ejecutar migraciones pendientes
npm run migration:run

# Revertir última migración
npm run migration:revert
```

En desarrollo y en producción el esquema lo controlan **siempre** las migraciones
(`synchronize: false` en `data-base.ts`): lo que no esté en una migración no existe.

---

## Tests

```bash
cd backend
npm test
```

`npm test` levanta la base de datos migrada y la API en el puerto 3999, y ejecuta las pruebas unitarias, las E2E y la colección de Postman (`backend/tests/postman`) con Newman. Requiere PostgreSQL (la variable `DATABASE_URL` debe apuntar a una base de pruebas).

---

## Integración y despliegue continuos (CI/CD)

El pipeline vive en `.github/workflows/` y corre en GitHub Actions:

```
PR / push a main ──► CI (ci.yml) ──► ¿pasó en main? ──► CD (cd.yml)
                     ├─ backend: build + Vitest + Newman      ├─ imágenes Docker → ghcr.io
                     │  (PostgreSQL 16 y Redis 7 de servicio) ├─ release con el APK de Android
                     ├─ frontend: build de producción         └─ redeploy en el hosting (opcional)
                     └─ android: cap sync + APK de depuración
```

- **CI** se ejecuta en cada pull request y en cada push a `main`/`develop`. Si algún job falla, el PR no debería fusionarse.
- **CD** arranca solo cuando CI termina bien sobre `main` (o a mano desde la pestaña *Actions* → *CD* → *Run workflow*). Publica:
  - `ghcr.io/<owner>/activateuniempresarial-backend` y `-frontend`, con las etiquetas `latest` y el SHA del commit.
  - Si existen los secretos `DOCKERHUB_USERNAME` y `DOCKERHUB_TOKEN`, las mismas imágenes en Docker Hub: `<usuario>/activate-backend` y `<usuario>/activate-frontend`.
  - Un *release* `v1.0.N` con el APK listo para instalar en Android.
  - Si existe el secreto `DEPLOY_HOOK_URLS` (URLs de *deploy hook* de Render, Railway, etc., separadas por coma), dispara el redeploy del servidor.

Configuración opcional en *Settings → Secrets and variables → Actions*:

| Nombre | Tipo | Uso |
|---|---|---|
| `MOBILE_API_URL` | Variable | URL pública del backend que usará el APK (por ejemplo, `https://api.midominio.com`). |
| `DEPLOY_HOOK_URLS` | Secreto | Deploy hooks del proveedor de hosting. |
| `DOCKERHUB_USERNAME` | Secreto | Usuario de Docker Hub (activa la publicación allí). |
| `DOCKERHUB_TOKEN` | Secreto | *Access token* de Docker Hub con permiso *Read & Write* (no la contraseña). |

Las credenciales nunca se escriben en los workflows: en CI se usan valores desechables para la base efímera del runner y el resto llega por secretos.

---

## Variables de entorno

Nunca se sube el `.env` al repositorio. Usa `.env.example` como plantilla.

| Variable | Descripción |
|---|---|
| `PORT` | Puerto de la API |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `JWT_SECRET` | Secreto para firmar los tokens |
| `JWT_EXPIRES_IN` | Vigencia del token |
| `BCRYPT_ROUNDS` | Costo del hash de contraseñas |
| `CORS_ORIGIN` | Origen permitido del frontend |
| `APP_TIMEZONE` | Zona horaria (default: America/Bogota) |
| `GEMINI_API_KEY` | Clave de Google AI Studio para las recomendaciones con IA. Si falta, el backend arranca igual y el endpoint responde 503 |
| `GEMINI_MODEL` | Modelo de Gemini a usar (default: `gemini-3.8-flash`) |
| `REDIS_URL` | Conexión a Redis para caché (ej. `redis://localhost:6379`). Si está vacía, la app funciona sin caché |
| `FRONTEND_URL` | Origen público del frontend, usado para armar enlaces compartibles (default: `http://localhost:4200`) |
| `FIREBASE_PROJECT_ID` | Proyecto de Firebase que emite los ID tokens del login con Google. Vacío desactiva ese login |

---

## Recomendaciones con IA

El endpoint `POST /api/ai/recommendation` devuelve una pausa recomendada para el
trabajador autenticado, a partir de su área, su historial reciente y el catálogo
de rutinas activas. Requiere el permiso `ai:recommend`, que tienen el
Administrador y el Trabajador.

```bash
curl -X POST http://localhost:3000/api/ai/recommendation \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{ "availableMinutes": 10 }'
```

Respuesta:

```json
{
  "routineType": "Pausa Visual",
  "durationMinutes": 10,
  "reason": "Después de varias horas frente a la pantalla, una pausa visual...",
  "source": "gemini",
  "context": {
    "areaName": "Tecnología",
    "availableMinutes": 10,
    "completedLast7Days": 3,
    "totalCompleted": 7
  }
}
```

Errores previstos: `400` si `availableMinutes` está fuera de 3–30, `503` si no
hay `GEMINI_API_KEY` configurada y `502` si el proveedor falla o devuelve una
respuesta inválida. La clave se obtiene en <https://aistudio.google.com/apikey>.

Las recomendaciones se cachean en **Redis** durante 5 minutos por usuario y
duración (`ai:recommendation:<id>:<minutos>`), para no gastar cuota ni latencia
repitiendo la misma consulta. La respuesta trae `cached: true` cuando vino de la
caché. Redis es opcional: si no está disponible, todo funciona igual pero sin
caché, y `/api/health` lo informa en el campo `redis`
(`connected`, `disabled` o `unavailable`).

Para levantarlo en local:

```bash
docker compose up -d redis
```

---

## Códigos QR

`GET /api/qr/routine/:id` devuelve el QR de una rutina para abrirla en el celular.
Requiere el permiso `routines:read` (lo tiene el Trabajador).

```bash
curl http://localhost:3000/api/qr/routine/3 -H "Authorization: Bearer <token>"
```

```json
{
  "text": "http://localhost:4200/app/rutinas/3",
  "dataUrl": "data:image/png;base64,iVBORw0KGgo..."
}
```

`dataUrl` es la imagen PNG lista para un `<img [src]>` y `text` es el enlace exacto
codificado. La URL se arma con `FRONTEND_URL`. En la app se muestra desde el
detalle de una rutina con el botón **Compartir por QR**, y la pantalla
`/app/escanear` lo lee con la cámara del dispositivo (con `jsqr`, sin enviar la
imagen a ningún servidor).

---

## Login con Google (Firebase)

La pantalla de login ofrece **Continuar con Google**. El flujo es:

1. Firebase Authentication (SDK web) autentica al usuario y devuelve un **ID token**.
2. El frontend lo envía a `POST /api/login/firebase`.
3. El backend verifica firma, emisor y audiencia contra las claves públicas de
   Google (JWKS) y busca el correo en la tabla local de usuarios.
4. Si el usuario existe y está activo, responde el **JWT de la app** con su rol y permisos.

No se crean usuarios automáticamente: un correo nuevo en Firebase no obtiene acceso
hasta que un administrador lo registre en el sistema.

Requisitos: `FIREBASE_PROJECT_ID` en el `.env` del backend y el proveedor **Google**
habilitado en la consola de Firebase. El `apiKey` web del frontend es público por
diseño; la seguridad la dan las reglas de Firebase y los dominios autorizados.

---

## Convenciones de trabajo

### Ramas

```
main          Estable, solo recibe merges desde develop
develop       Integración del equipo
feature/xxx   Funcionalidad nueva
fix/xxx       Corrección de errores
```

Nadie hace push directo a `main`. Todo entra por Pull Request con al menos una revisión.

### Commits

Se usa Conventional Commits:

```
feat: agregar endpoint de historial de pausas
fix: corregir cálculo de duración real
docs: actualizar README con comandos de Capacitor
refactor: extraer lógica de notificación a un servicio
```

---

## Equipo

Allison, Hector, Bryan y Sharit — Promoción 16B.
