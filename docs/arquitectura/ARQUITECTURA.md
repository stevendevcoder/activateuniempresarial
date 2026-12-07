# Arquitectura de ACTIVATE Uniempresarial

Plataforma de pausas activas para la Universidad Uniempresarial: un panel web para la
administración (salud ocupacional) y un portal/app móvil para las personas trabajadoras.

Los diagramas están escritos en [Mermaid](https://mermaid.js.org/), así que GitHub los muestra
directamente al abrir este archivo. Cada uno también está exportado en PNG (alta resolución, para
diapositivas e informes) en [`img/`](img/).

| # | Diagrama | Qué muestra |
|---|---|---|
| 1 | [Contexto general](#1-contexto-general) | Actores, la plataforma y los servicios externos · [PNG](img/01-contexto-general.png) |
| 2 | [Contenedores (Docker Compose)](#2-contenedores-docker-compose) | Servicios, puertos, volúmenes y red · [PNG](img/02-contenedores-docker.png) |
| 3 | [Despliegue en máquinas virtuales (Vagrant)](#3-despliegue-en-máquinas-virtuales-vagrant) | Las 3 VMs, sistemas operativos y firewall · [PNG](img/03-despliegue-vagrant.png) |
| 4 | [Pipeline CI/CD (GitHub Actions)](#4-pipeline-cicd-github-actions) | Jobs, artefactos y destinos · [PNG](img/04-pipeline-cicd.png) |
| 5 | [Backend: arquitectura hexagonal](#5-backend-arquitectura-hexagonal) | Capas, módulos y adaptadores · [PNG](img/05-backend-hexagonal.png) |
| 6 | [Frontend web y móvil](#6-frontend-web-y-móvil) | Angular + Ionic + Capacitor · [PNG](img/06-frontend-web-movil.png) |
| 7 | [Secuencia: inicio de sesión](#7-secuencia-inicio-de-sesión) | JWT, rate limiting, Firebase · [PNG](img/07-secuencia-login.png) |
| 8 | [Secuencia: registrar una pausa](#8-secuencia-registrar-una-pausa-activa) | Portal, QR, geolocalización, IA · [PNG](img/08-secuencia-pausa.png) |
| 9 | [Modelo de datos](#9-modelo-de-datos-postgresql) | Tablas del esquema `users` · [PNG](img/09-modelo-datos.png) |
| 10 | [Estrategia de pruebas](#10-estrategia-de-pruebas) | Qué prueba cada herramienta · [PNG](img/10-estrategia-pruebas.png) |

---

## 1. Contexto general

```mermaid
flowchart LR
    admin(["👩‍💼 Administrador<br/>Salud ocupacional"])
    worker(["🧑‍💻 Trabajador<br/>docente / administrativo"])

    subgraph activate["ACTIVATE Uniempresarial"]
        web["Panel web<br/>Angular 19 + Ionic"]
        app["App Android<br/>Capacitor 8"]
        api["API REST<br/>Node.js 22 · Express 5"]
        db[("PostgreSQL 16")]
        cache[("Redis 7")]
    end

    gemini["Google Gemini<br/>recomendador IA"]
    firebase["Firebase Auth<br/>login con Google"]
    push["Servicios Web Push<br/>(FCM / Mozilla)"]
    smtp["SMTP<br/>recuperación de contraseña"]
    gh["GitHub<br/>Actions · GHCR · Releases"]

    admin -->|HTTPS| web
    worker -->|HTTPS| web
    worker -->|instala APK| app
    web -->|/api JSON + JWT| api
    app -->|/api JSON + JWT| api
    api --> db
    api --> cache
    api -->|prompt| gemini
    web -->|signInWithPopup| firebase
    api -->|verifica ID token| firebase
    api -->|VAPID| push
    api -.->|opcional| smtp
    gh -.->|imágenes y APK| activate
```

## 2. Contenedores (Docker Compose)

`docker compose up -d` levanta toda la plataforma en una sola máquina. El navegador solo
habla con Nginx (puerto 8080); Nginx sirve el build de Angular y reenvía `/api` al backend.

```mermaid
flowchart TB
    browser(["Navegador<br/>http://localhost:8080"])
    k6(["k6 / Cypress / Newman<br/>(pruebas)"])

    subgraph host["Docker Desktop · red activateuniempresarial_default"]
        direction TB
        fe["<b>frontend</b><br/>nginx:alpine<br/>build Angular + Ionic<br/>:80 → host 8080"]
        be["<b>backend</b><br/>node:22-alpine · Express<br/>:3000 (solo red interna)<br/>healthcheck /api/health"]
        db[("<b>db</b> · pausas_db<br/>postgres:16-alpine<br/>:5432 → host 5433")]
        redis[("<b>redis</b> · pausas_redis<br/>redis:7-alpine<br/>:6379")]
        pga["<b>pgadmin</b><br/>perfil tools (opcional)"]

        vdb[/"volumen db_data"/]
        vup[/"volumen uploads_data<br/>videos y avatares"/]
        init[/"./db → docker-entrypoint-initdb.d<br/>01_schema · 02_seed · 03_geo"/]
    end

    browser --> fe
    fe -->|proxy_pass /api| be
    be -->|TypeORM| db
    be -->|caché recomendaciones IA| redis
    pga -.-> db
    db --- vdb
    db --- init
    be --- vup
    k6 -.->|http://backend:3000| be

    classDef svc fill:#e0ecff,stroke:#2457c5,color:#0b1f4d
    classDef data fill:#fff4d6,stroke:#b7791f,color:#4a2c00
    class fe,be,pga svc
    class db,redis data
```

Orden de arranque (`depends_on` + healthchecks): `db` y `redis` sanos → `backend` sano → `frontend`.

| Servicio | Imagen | Puerto | Persistencia | Healthcheck |
|---|---|---|---|---|
| frontend | `ghcr.io/…/activate-frontend` (Nginx) | 8080 → 80 | — | — |
| backend | `ghcr.io/…/activate-backend` (Node 22) | interno 3000 | `uploads_data` | `GET /api/health` |
| db | `postgres:16-alpine` | 5433 → 5432 | `db_data` | `pg_isready` |
| redis | `redis:7-alpine` | 6379 | — (caché) | `redis-cli ping` |
| pgadmin | `dpage/pgadmin4` | perfil `tools` | — | — |

## 3. Despliegue en máquinas virtuales (Vagrant)

`deploy/Vagrantfile` reproduce la arquitectura en tres capas físicas separadas, cada una con un
sistema operativo distinto y su propio firewall. Cada VM clona el repositorio desde GitHub
(rama `main` por defecto).

```mermaid
flowchart TB
    user(["Navegador del anfitrión<br/>http://localhost:8080"])
    github[("GitHub<br/>repositorio · rama main")]

    subgraph vbox["VirtualBox · red privada 192.168.56.0/24"]
        direction TB
        subgraph fe["VM frontend · CentOS Stream 9 · 192.168.56.30 · 2 GB"]
            nginx["Nginx :80<br/>Angular compilado<br/>SELinux httpd_can_network_connect"]
            fw1{{"firewalld: ssh, http"}}
        end
        subgraph be["VM backend · Ubuntu 22.04 · 192.168.56.20 · 1.5 GB"]
            node["activate-backend (systemd)<br/>Node.js 22 + tsx :3000"]
            redis[("Redis 127.0.0.1:6379")]
            fw2{{"ufw: 3000 solo desde .30"}}
        end
        subgraph dbvm["VM db · Debian 12 · 192.168.56.10 · 1 GB"]
            pg[("PostgreSQL 15 :5432<br/>pausas_activas")]
            fw3{{"ufw: 5432 solo desde .20"}}
        end
    end

    user -->|"port forward 8080 → 80"| nginx
    nginx -->|/api| node
    node --> redis
    node -->|scram-sha-256| pg
    github -. git clone / fetch .-> fe
    github -. git clone / fetch .-> be
    github -. git clone / fetch .-> dbvm
```

Secretos: la contraseña de PostgreSQL se toma de `ACTIVATE_DB_PASSWORD` o se genera en
`deploy/.vagrant-secrets/` (ignorado por git); el JWT y las claves VAPID se generan dentro de la
VM backend en `/etc/activate/secrets.env` y se conservan entre redespliegues.

## 4. Pipeline CI/CD (GitHub Actions)

```mermaid
flowchart LR
    dev(["git push / pull request"]) --> ci

    subgraph ci["CI · .github/workflows/ci.yml"]
        direction TB
        b["<b>backend</b><br/>servicios Postgres 16 + Redis 7<br/>npm ci · tsc · Vitest + Newman<br/>(88 pruebas)"]
        f["<b>frontend</b><br/>npm ci · Karma/Jasmine headless<br/>(65 pruebas + cobertura)<br/>ng build producción"]
        a["<b>android</b><br/>JDK 21 · cap sync<br/>gradlew assembleDebug"]
    end

    ci -->|"workflow_run: success en main"| cd

    subgraph cd["CD · .github/workflows/cd.yml"]
        direction TB
        img["<b>docker-images</b> (matrix)<br/>backend · frontend<br/>→ ghcr.io y Docker Hub<br/>:latest y :sha"]
        rel["<b>android-release</b><br/>APK apuntando a vars.MOBILE_API_URL<br/>→ GitHub Release v1.0.N"]
        dep["<b>deploy</b><br/>webhooks DEPLOY_HOOK_URLS<br/>(Render / Railway / servidor)"]
        img --> dep
    end

    img --> ghcr[("GHCR · Docker Hub")]
    rel --> release[("Releases · APK")]
    dep --> prod["Servidor / hosting<br/>docker compose pull && up -d"]
    ghcr -.-> vag["Vagrant / Docker local<br/>(misma rama main)"]
```

## 5. Backend: arquitectura hexagonal

Cada módulo de `backend/src/modules/<módulo>` separa **dominio**, **aplicación** (casos de uso),
**puertos** (interfaces) e **infraestructura** (adaptadores HTTP, persistencia y servicios externos).

```mermaid
flowchart LR
    subgraph inbound["Adaptadores de entrada"]
        http["Express Router + Controllers<br/>infrastructure/http"]
        sched["Scheduler (cron)<br/>cronogramas y recordatorios"]
    end

    subgraph core["Núcleo"]
        app["Aplicación<br/>services · commands · queries<br/>DTOs + validación Joi"]
        dom["Dominio<br/>entidades y reglas"]
        ports["Puertos<br/>repositorios · verificadores · notificadores"]
    end

    subgraph outbound["Adaptadores de salida"]
        repo["TypeORM repositories<br/>infrastructure/persistence"]
        gem["Gemini client<br/>(fetch)"]
        fb["Firebase token verifier"]
        wp["web-push (VAPID)"]
        rds["Redis client"]
        fs["Disco: uploads<br/>(multer)"]
    end

    mw["Middlewares transversales<br/>CORS · trust proxy · rate limit<br/>authenticateToken (JWT) · requirePermission (RBAC)"]

    mw --> http
    http --> app
    sched --> app
    app --> dom
    app --> ports
    ports -.implementa.-> repo
    ports -.implementa.-> gem
    ports -.implementa.-> fb
    ports -.implementa.-> wp
    ports -.implementa.-> rds
    ports -.implementa.-> fs
    repo --> pg[("PostgreSQL")]
    rds --> redis[("Redis")]
```

Módulos: `auth` (login, usuarios, recuperación de contraseña, Google) · `roles` (RBAC con
permisos) · `areas` · `routines` · `routine-types` · `media` (videos) · `schedules`
(cronogramas) · `pausas` · `portal` (endpoints `/me/*` del trabajador) · `analytics`
(KPIs, exportación PDF/XLSX) · `ai` (recomendador Gemini + caché Redis) · `push`
(notificaciones) · `qr` · `privacy` (consentimiento y retención, Habeas Data) · `config`
(festivos, parámetros) · `telemetry`.

## 6. Frontend web y móvil

```mermaid
flowchart TB
    subgraph angular["Angular 19 standalone · Ionic 9 · Tailwind v4"]
        routes["app.routes.ts<br/>authGuard · roleGuard"]
        subgraph pages["Páginas"]
            login["login · recuperar contraseña"]
            adminp["admin/: dashboard · trabajadores · áreas · rutinas<br/>videos · cronogramas · seguimiento · privacidad · configuración"]
            workerp["worker/: inicio · pausas · historial · notificaciones · perfil"]
        end
        core["core/: AuthService · ApiServices · DialogService<br/>authInterceptor (Bearer + 401 → logout)"]
        shared["shared/: avatar · componentes comunes"]
    end

    cap["Capacitor 8<br/>Android: geolocalización · cámara (QR) · push"]
    fbsdk["Firebase JS SDK"]
    api["API /api"]

    routes --> pages
    pages --> core
    pages --> shared
    core -->|HttpClient| api
    login --> fbsdk
    angular -->|ng build + cap sync| cap
```

## 7. Secuencia: inicio de sesión

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant W as Angular (LoginComponent)
    participant N as Nginx
    participant A as API /api/login
    participant RL as loginLimiter (10 / 15 min por IP)
    participant DB as PostgreSQL

    U->>W: correo + contraseña
    W->>W: validación del formulario (email, mínimo 6)
    W->>N: POST /api/login
    N->>A: proxy (X-Forwarded-For)
    A->>RL: ¿supera el límite?
    alt más de 10 intentos
        RL-->>W: 429 Demasiados intentos
    else permitido
        A->>DB: usuario por email (activo)
        A->>A: bcrypt.compare
        alt credenciales válidas
            A-->>W: 200 { token JWT 1h }
            W->>A: GET /api/me (Bearer)
            A-->>W: perfil + rol + permisos
            W->>W: guarda sesión y redirige (/admin o /app)
        else inválidas
            A-->>W: 401 "Credenciales inválidas"
        end
    end
```

## 8. Secuencia: registrar una pausa activa

```mermaid
sequenceDiagram
    autonumber
    actor T as Trabajador
    participant P as Portal / App
    participant A as API
    participant AI as Gemini + Redis
    participant DB as PostgreSQL
    participant WP as Web Push

    A-)WP: recordatorio programado (scheduler)
    WP-)P: notificación "Hora de tu pausa"
    T->>P: abre la pausa (o escanea el QR de la rutina)
    P->>A: GET /api/qr/routine/:id · GET /api/routines
    P->>A: POST /api/ai/recommendation (opcional)
    A->>AI: ¿hay respuesta en caché?
    AI-->>A: rutina sugerida
    T->>P: realiza la rutina guiada (videos)
    P->>P: geolocalización aproximada (3 decimales, voluntaria)
    P->>A: POST /api/me/pauses
    A->>DB: INSERT pausa / pausa_event
    A-->>P: 201 + racha y estadísticas
```

## 9. Modelo de datos (PostgreSQL)

Esquema `users` definido en `db/01_schema.sql` (+ migración `03_approximate_pause_location.sql`).

```mermaid
erDiagram
    ROLE ||--o{ USER : "tiene"
    ROLE ||--o{ ROLE_PERMISSION : ""
    PERMISSION ||--o{ ROLE_PERMISSION : ""
    AREA ||--o{ USER : "agrupa"
    USER |o--o{ AREA : "es responsable"
    ROUTINE_TYPE ||--o{ ROUTINE : "clasifica"
    ROUTINE ||--o{ ROUTINE_VIDEO : ""
    VIDEO ||--o{ ROUTINE_VIDEO : ""
    AREA ||--o{ SCHEDULE : "programa"
    ROUTINE ||--o{ SCHEDULE : ""
    SCHEDULE ||--o{ SCHEDULE_EVENT : "genera"
    USER ||--o{ PAUSA : "realiza"
    ROUTINE ||--o{ PAUSA : ""
    PAUSA ||--o{ PAUSA_EVENT : ""
    SCHEDULE_EVENT ||--o{ PAUSA_EVENT : ""
    USER ||--o{ PAUSA_EVENT : ""
    USER ||--o{ CONSENT : "acepta"
    USER ||--o{ PASSWORD_RESET : "solicita"
    USER ||--o{ PUSH_SUBSCRIPTION : "registra"

    USER {
        int id_user PK
        string name_user
        string email_user UK
        string password_user "bcrypt"
        int status_user
        int id_role FK
        int id_area FK
        bool anonymized_user
    }
    AREA {
        int id_area PK
        string name_area
        int id_responsible_user FK
        int status_area "0 = borrado lógico"
    }
    ROUTINE {
        int id_routine PK
        int id_routine_type FK
    }
    PAUSA_EVENT {
        int id_pausa_event PK
        int id_user FK
        int id_pausa FK
        int id_schedule_event FK
        int event_type
        float latitude "aprox."
        float longitude "aprox."
    }
```

## 10. Estrategia de pruebas

```mermaid
flowchart TB
    subgraph piramide["Pirámide de pruebas"]
        direction TB
        e2e["E2E funcionales · Cypress 16<br/>15 escenarios en el navegador"]
        api["Contrato de API · Postman/Newman<br/>+ E2E backend (Supertest)"]
        unitb["Unitarias backend · Vitest<br/>servicios, validaciones, middlewares"]
        unitf["Unitarias frontend · Karma + Jasmine<br/>servicios, guard, interceptor, componentes"]
    end
    perf["Rendimiento · k6<br/>carga 50 VU · pico 100 VU · rate limiting"]
    ci["GitHub Actions<br/>backend + frontend en cada push/PR"]

    unitb --> ci
    unitf --> ci
    api --> ci
    e2e -.->|local contra Docker| piramide
    perf -.->|local contra Docker| piramide
```

El detalle y los resultados están en [`docs/pruebas/INFORME_DE_PRUEBAS.md`](../pruebas/INFORME_DE_PRUEBAS.md).
