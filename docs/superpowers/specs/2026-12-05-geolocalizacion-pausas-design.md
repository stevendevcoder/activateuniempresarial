# Diseño: geolocalización de pausas

## Objetivo

Permitir que un trabajador registre una ubicación aproximada al iniciar una pausa activa, usando el plugin oficial de Capacitor en la aplicación nativa y la API estándar de geolocalización como alternativa web.

## Límites de privacidad

- Es una preferencia voluntaria, desactivada por defecto.
- La ubicación se solicita una sola vez al comenzar una pausa; nunca se observa en segundo plano.
- Antes de enviarla se redondea a tres decimales (aprox. 110 m) y no se conserva la precisión, altitud, rumbo ni velocidad originales.
- Si el permiso se deniega, la pausa continúa normalmente y no se almacena una ubicación.
- Solo el propio trabajador puede consultar el indicador de que registró ubicación; no se agrega un mapa administrativo en esta entrega.

## Flujo

1. El trabajador habilita “Ubicación aproximada al iniciar pausas” en Perfil.
2. Al abrir el reproductor de una rutina, `GeolocationService` solicita una posición única.
3. El servicio usa el plugin oficial `@capacitor/geolocation` si corre en Capacitor y `navigator.geolocation` en web.
4. El reproductor registra el evento de inicio existente y le adjunta la ubicación aproximada cuando está disponible.
5. El backend valida los rangos de latitud/longitud y persiste los valores redondeados en `pausa_event`.

## Responsabilidades

- `GeolocationService`: detección de plataforma, permisos, lectura puntual, redondeo y resultado sin lanzar errores de UX.
- `AuthService`: preferencia local de privacidad del trabajador.
- `PlayerComponent`: orquesta la captura no bloqueante al iniciar la pausa.
- Telemetría backend: valida, persiste y expone ubicación aproximada solo en eventos propios.
- Migración: añade columnas anulables e índice temporal existente, sin alterar eventos pasados.
