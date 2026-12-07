# Product Backlog — ACTIVATE Uniempresarial

Marco de trabajo: **Scrum** · 4 integrantes · 4 sprints de 2 semanas · estimación en puntos de
historia (Fibonacci). Los identificadores de épica (`EPxx`) son los mismos que aparecen en el
código y en `db/01_schema.sql`.

> Las fechas de los sprints son una propuesta para el tablero; ajústenlas a las fechas reales del
> semestre si son distintas.

## Roles Scrum

| Rol | Integrante |
|---|---|
| Product Owner | Steven Serna Zuluaga |
| Scrum Master | (por definir en el equipo) |
| Equipo de desarrollo | Steven Serna Zuluaga · Allison (@allisonguerrero420s) · Brayam (@brachadiazz) · Nicol (@nicol123franco) |

## Definition of Ready (DoR)

- La historia sigue el formato *Como … quiero … para …*.
- Tiene criterios de aceptación verificables y está estimada.
- No depende de otra historia que no esté terminada (o la dependencia está identificada).

## Definition of Done (DoD)

1. El código está en una rama, revisado en un pull request y fusionado a `main`.
2. El pipeline de CI está en verde (build + pruebas backend + pruebas frontend + APK).
3. Tiene pruebas automatizadas (unitarias y/o E2E) para los criterios de aceptación.
4. No expone secretos (`.env` fuera del repositorio) y valida las entradas.
5. Funciona en el stack de Docker y, si aplica, en la app Android.
6. La documentación (README, diagramas o manual) está actualizada.

## Épicas

| Épica | Nombre | Asignatura |
|---|---|---|
| EP01 | Autenticación y sesión | Ambas |
| EP02 | Roles y permisos (RBAC) | Ambas |
| EP03 | Áreas / facultades | Ambas |
| EP04 | Gestión de usuarios | Ambas |
| EP05 | Repositorio multimedia (videos) | Ambas |
| EP06 | Tipos de rutina | Ambas |
| EP07 | Rutinas de pausa activa | Ambas |
| EP08/09 | Registro de pausas (ejecutadas y programadas) | Ambas |
| EP10 | Notificaciones push | Apps Híbridas |
| EP11 | Aplazamientos y cancelaciones | Ambas |
| EP12 | Cronogramas y motor de programación | Ambas |
| EP13 | Telemetría y cumplimiento | Ambas |
| EP14 | Analítica y reportes | Ambas |
| EP15 | Configuración y festivos | Ambas |
| EP16 | Privacidad y Habeas Data (Ley 1581) | Ambas |
| EP17 | Recomendaciones con IA (Gemini) | Apps Híbridas |
| EP18 | Caché con Redis | Despliegues |
| EP19 | Códigos QR | Apps Híbridas |
| EP20 | App móvil híbrida (Ionic + Capacitor) | Apps Híbridas |
| EP21 | Contenedores y máquinas virtuales | Despliegues |
| EP22 | Integración y despliegue continuo | Despliegues |
| EP23 | Calidad y pruebas | Ambas |
| EP24 | Documentación y entrega | Ambas |

## Sprints

| Sprint | Fechas (propuesta) | Objetivo |
|---|---|---|
| Sprint 1 | 12 – 25 oct 2026 | Base de la plataforma: login, roles, áreas, usuarios y esquema de datos |
| Sprint 2 | 26 oct – 8 nov 2026 | Contenido y operación: videos, rutinas, cronogramas y portal del trabajador |
| Sprint 3 | 9 – 22 nov 2026 | App móvil híbrida y funciones nativas: Capacitor, push, QR, geolocalización, IA |
| Sprint 4 | 23 nov – 7 dic 2026 | Despliegue y calidad: Docker, Vagrant, CI/CD, pruebas, documentación y entrega |

## Historias de usuario

Prioridad MoSCoW: **M** = Must, **S** = Should, **C** = Could. Estado: ✅ Hecho · 🔄 En progreso · ⏳ Pendiente.

### Sprint 1 — Base de la plataforma

| ID | Épica | Historia | Criterios de aceptación | Pts | Prio | Estado |
|---|---|---|---|---:|:---:|:---:|
| HU-01 | EP01 | Como **usuario** quiero iniciar sesión con correo y contraseña para acceder a mi panel | • Credenciales válidas → JWT de 1 h y redirección según rol · • Inválidas → 401 con mensaje claro · • Formulario valida email y mínimo 6 caracteres | 5 | M | ✅ |
| HU-02 | EP01 | Como **usuario** quiero cerrar sesión para que nadie use mi cuenta | • Borra el token y la sesión local · • Las rutas privadas redirigen a `/login` | 2 | M | ✅ |
| HU-03 | EP01 | Como **usuario** quiero recuperar mi contraseña por correo para no perder el acceso | • Enlace con token de un solo uso y vencimiento · • Límite de 5 solicitudes / 15 min | 5 | S | ✅ |
| HU-04 | EP01 | Como **administrador** quiero que el login limite los intentos para evitar ataques de fuerza bruta | • Tras 10 intentos fallidos en 15 min por IP → 429 | 2 | M | ✅ |
| HU-05 | EP02 | Como **administrador** quiero definir roles con permisos por módulo para controlar qué ve cada persona | • CRUD de roles · • Catálogo de permisos · • Endpoints protegidos devuelven 403 sin permiso | 8 | M | ✅ |
| HU-06 | EP03 | Como **administrador** quiero registrar, editar y desactivar áreas para organizar a los trabajadores | • CRUD con confirmación · • Buscador y filtros · • Desactivar no borra el historial (borrado lógico) | 5 | M | ✅ |
| HU-07 | EP04 | Como **administrador** quiero gestionar usuarios (alta, edición, estado, área y rol) | • Email único · • Contraseña con letras y números, cifrada con bcrypt · • Listado con filtros | 8 | M | ✅ |
| HU-08 | EP24 | Como **equipo** queremos el modelo de datos y su script SQL para tener una base común | • `db/01_schema.sql` y `02_seed.sql` · • Diagrama entidad-relación | 3 | M | ✅ |

### Sprint 2 — Contenido y operación

| ID | Épica | Historia | Criterios de aceptación | Pts | Prio | Estado |
|---|---|---|---|---:|:---:|:---:|
| HU-09 | EP05 | Como **administrador** quiero subir videos de ejercicios para armar las rutinas | • Formatos de video y máximo 200 MB · • Reproducción en streaming | 5 | M | ✅ |
| HU-10 | EP06 | Como **administrador** quiero clasificar las rutinas por tipo (visual, estiramiento, respiración…) | • CRUD de tipos de rutina | 2 | S | ✅ |
| HU-11 | EP07 | Como **administrador** quiero crear rutinas con varios videos en orden | • Asociar y ordenar videos · • Se muestra con sus videos en el portal | 5 | M | ✅ |
| HU-12 | EP12 | Como **administrador** quiero programar cronogramas de pausas por área para que cada trabajador las reciba a su hora | • Días y horas por área · • Respeta festivos · • El motor genera los eventos | 8 | M | ✅ |
| HU-13 | EP08/09 | Como **trabajador** quiero ver mi pausa del día y realizar la rutina guiada | • Portal muestra la próxima pausa · • Reproduce la rutina paso a paso | 5 | M | ✅ |
| HU-14 | EP08/09 | Como **trabajador** quiero registrar la pausa realizada para llevar mi historial y racha | • `POST /api/me/pauses` · • Historial, estadísticas y racha | 5 | M | ✅ |
| HU-15 | EP11 | Como **trabajador** quiero aplazar o cancelar una pausa indicando el motivo | • Máximo de aplazamientos configurable · • Motivo obligatorio al cancelar | 3 | S | ✅ |
| HU-16 | EP13 | Como **administrador** quiero ver el cumplimiento por área y por persona | • Porcentaje de cumplimiento · • Detalle por trabajador | 5 | M | ✅ |
| HU-17 | EP14 | Como **administrador** quiero exportar reportes en PDF y Excel para presentarlos a la dirección | • Exportación PDF y XLSX con filtros de fecha | 5 | S | ✅ |
| HU-18 | EP15 | Como **administrador** quiero configurar parámetros globales y festivos | • Festivos de Colombia · • Duración y aplazamientos máximos | 3 | S | ✅ |
| HU-19 | EP16 | Como **trabajador** quiero aceptar el tratamiento de datos y poder pedir su eliminación (Ley 1581) | • Consentimiento registrado · • Solicitud de eliminación · • Retención y anonimización | 5 | M | ✅ |

### Sprint 3 — App móvil híbrida y funciones nativas

| ID | Épica | Historia | Criterios de aceptación | Pts | Prio | Estado |
|---|---|---|---|---:|:---:|:---:|
| HU-20 | EP20 | Como **trabajador** quiero instalar la aplicación en mi Android para usarla sin el navegador | • Proyecto Capacitor 8 · • APK generado e instalable · • Misma base de código que la web | 8 | M | ✅ |
| HU-21 | EP20 | Como **trabajador** quiero una interfaz adaptada al celular | • Componentes Ionic · • Diseño adaptable probado en viewport móvil | 5 | M | ✅ |
| HU-22 | EP10 | Como **trabajador** quiero recibir una notificación cuando sea hora de mi pausa | • Web Push con VAPID · • Suscripción por dispositivo · • Se olvida al cerrar sesión | 8 | M | ✅ |
| HU-23 | EP19 | Como **trabajador** quiero escanear el QR de una rutina para abrirla directamente | • Backend genera el QR · • Escáner con la cámara | 5 | S | ✅ |
| HU-24 | EP20 | Como **administrador** quiero conocer la ubicación aproximada de las pausas (voluntaria) | • Plugin de geolocalización · • Redondeo a 3 decimales · • Opcional para el trabajador | 5 | C | ✅ |
| HU-25 | EP01 | Como **usuario** quiero iniciar sesión con mi cuenta de Google | • Firebase Auth en el cliente · • El backend verifica el ID token | 5 | S | ✅ |
| HU-26 | EP17 | Como **trabajador** quiero que la IA me recomiende la pausa más adecuada | • Gemini con prompt contextual · • Respuesta por reglas si no hay clave | 8 | S | ✅ |
| HU-27 | EP18 | Como **equipo** queremos cachear las recomendaciones en Redis para reducir costo y latencia | • Redis opcional · • Las respuestas expiran · • La app funciona sin Redis | 3 | S | ✅ |

### Sprint 4 — Despliegue continuo, calidad y entrega

| ID | Épica | Historia | Criterios de aceptación | Pts | Prio | Estado |
|---|---|---|---|---:|:---:|:---:|
| HU-28 | EP21 | Como **equipo** queremos contenerizar la aplicación para ejecutarla igual en cualquier máquina | • Dockerfile backend y frontend · • `docker compose` con db, redis, backend, frontend y healthchecks | 5 | M | ✅ |
| HU-29 | EP21 | Como **equipo** queremos desplegar en 3 máquinas virtuales (una por capa) | • Vagrantfile con Debian, Ubuntu y CentOS · • Firewall por capa · • Sin contraseñas en el repositorio | 8 | M | ✅ |
| HU-30 | EP22 | Como **equipo** queremos integración continua para detectar errores en cada push | • GitHub Actions: build y pruebas de backend y frontend, APK de Android | 5 | M | ✅ |
| HU-31 | EP22 | Como **equipo** queremos despliegue continuo al fusionar a `main` | • Imágenes en GHCR · • Release con APK · • Webhook de redeploy | 8 | M | ✅ |
| HU-32 | EP23 | Como **equipo** queremos pruebas unitarias del backend y de la API | • Vitest + Supertest · • Colección Postman ejecutada con Newman | 5 | M | ✅ |
| HU-33 | EP23 | Como **equipo** queremos pruebas unitarias del frontend | • Karma + Jasmine · • Servicios, guard, interceptor y componentes · • Cobertura reportada | 5 | M | ✅ |
| HU-34 | EP23 | Como **equipo** queremos pruebas funcionales E2E de los flujos principales | • Cypress: login, panel admin, portal del trabajador, control de acceso | 5 | M | ✅ |
| HU-35 | EP23 | Como **equipo** queremos pruebas de rendimiento para conocer la capacidad del sistema | • k6 con carga, pico y rate limiting · • Umbrales de latencia y errores | 5 | M | ✅ |
| HU-36 | EP24 | Como **equipo** queremos un informe consolidado de pruebas | • Resultados, análisis y hallazgos | 3 | M | ✅ |
| HU-37 | EP24 | Como **equipo** queremos diagramas de arquitectura (general, contenedores, despliegue, CI/CD) | • Mermaid + PNG en `docs/arquitectura` | 3 | M | ✅ |
| HU-38 | EP24 | Como **equipo** queremos presentar el proyecto (demo + sustentación) | • Demo web y Android · • Pipeline en vivo | 3 | M | 🔄 |

### Mejoras para un siguiente incremento (Product Backlog)

| ID | Épica | Historia | Origen | Pts | Prio | Estado |
|---|---|---|---|---:|:---:|:---:|
| HU-39 | EP03 | Como **administrador** quiero que "Eliminar área" diga "Desactivar" y oculte las inactivas | Hallazgo O1 de pruebas | 2 | S | ⏳ |
| HU-40 | EP01 | Como **equipo** queremos limitar peticiones por usuario y no por IP, para no bloquear al campus detrás de NAT | Hallazgo O2 de pruebas | 3 | S | ⏳ |
| HU-41 | EP04 | Como **usuario** quiero usar símbolos en mi contraseña (mínimo 8 caracteres) | Hallazgo O3 de pruebas | 2 | S | ⏳ |
| HU-42 | EP22 | Como **equipo** queremos ejecutar Cypress en el pipeline contra el stack de Docker | Mejora de CI | 5 | C | ⏳ |
| HU-43 | EP20 | Como **trabajador de iPhone** quiero la app en iOS | Alcance futuro | 8 | C | ⏳ |

## Resumen de velocidad

| Sprint | Historias | Puntos comprometidos | Puntos terminados |
|---|---:|---:|---:|
| Sprint 1 | 8 | 38 | 38 |
| Sprint 2 | 11 | 51 | 51 |
| Sprint 3 | 8 | 47 | 47 |
| Sprint 4 | 11 | 55 | 52 (HU-38 en curso) |
| **Total** | **38** | **191** | **188** |
