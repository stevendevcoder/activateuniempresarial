# Plan: geolocalización aproximada de pausas

## Mapa de archivos

- `frontend/package.json`: dependencia oficial de Capacitor.
- `frontend/src/app/core/services/geolocation.service.ts`: adaptador nativo/web y redondeo.
- `frontend/src/app/core/models.ts`, `auth.service.ts`, `perfil.component.*`: preferencia opt-in.
- `frontend/src/app/pages/worker/player.component.ts`: captura puntual al comenzar la pausa.
- `backend/src/migrations/*`: columnas anulables para coordenadas aproximadas.
- `backend/src/modules/telemetry/*`: contrato, validación, repositorio y respuesta.

## Tareas

1. Añadir pruebas unitarias del adaptador de ubicación: redondea a tres decimales, no obtiene datos si la preferencia está desactivada y degrada con seguridad si se deniega el permiso.
2. Instalar `@capacitor/geolocation`, implementar el adaptador y verificar el build Angular.
3. Añadir la preferencia local apagada por defecto y el control accesible en Perfil; verificar el cambio de estado y la compilación.
4. Añadir pruebas de validación para coordenadas y una migración con `latitude`/`longitude` anulables; extender entidad y repositorio sin modificar eventos existentes.
5. Adjuntar ubicación no bloqueante al evento `INICIO` del reproductor; verificar build backend y frontend.
6. Reconstruir Docker, aplicar migraciones en la base local, comprobar salud y un evento de inicio sin ubicación y otro con coordenadas válidas.
7. Revisar diferencias, ejecutar comprobaciones de formato/compilación, crear commit y subir `allison`.
