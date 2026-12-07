import { defineConfig } from 'cypress';

/**
 * Pruebas funcionales (E2E) con Cypress contra la aplicación desplegada.
 *
 * Por defecto apuntan al stack de Docker Compose (http://localhost:8080). Las
 * credenciales del administrador NO se escriben aquí: se leen de
 * `cypress.env.json` (ignorado por git) o de las variables de entorno
 * CYPRESS_ADMIN_EMAIL y CYPRESS_ADMIN_PASSWORD.
 *
 *   npm run e2e        -> corrida headless (la que se documenta en el informe)
 *   npm run e2e:open   -> interfaz interactiva de Cypress
 */
export default defineConfig({
  e2e: {
    baseUrl: process.env['CYPRESS_BASE_URL'] ?? 'http://localhost:8080',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 1366,
    viewportHeight: 768,
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
    retries: { runMode: 1, openMode: 0 },
    setupNodeEvents(on) {
      on('task', { log(message: string) { console.log(message); return null; } });
    },
  },
});
