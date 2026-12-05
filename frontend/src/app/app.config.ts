import { ApplicationConfig, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor, errorInterceptor } from './core/interceptors/auth.interceptor';
import { provideIonicAngular } from '@ionic/angular/provide';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    // Inicializa Ionic una sola vez para que las vistas Angular puedan usar
    // componentes, gestos, overlays y áreas seguras de dispositivo.
    provideIonicAngular({ mode: 'md' }),
    { provide: LOCALE_ID, useValue: 'es-CO' },
  ],
};
