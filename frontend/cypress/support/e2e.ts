/// <reference types="cypress" />

/**
 * Comandos compartidos por las pruebas funcionales.
 *
 * El backend limita los intentos de login (10 cada 15 min por IP), así que las
 * sesiones se reutilizan con `cy.session` en lugar de iniciar sesión en cada prueba.
 */

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** Inicia sesión llenando el formulario real del login. */
      loginByUi(email: string, password: string): Chainable<void>;
      /** Sesión de administrador cacheada entre pruebas (login por la interfaz una sola vez). */
      loginAsAdmin(): Chainable<void>;
      /** Obtiene un JWT de administrador directamente de la API. */
      adminToken(): Chainable<string>;
      /** Lee las credenciales del administrador de forma segura (cy.env). */
      adminCredentials(): Chainable<{ email: string; password: string }>;
    }
  }
}

Cypress.Commands.add('adminCredentials', () => {
  return cy.env(['ADMIN_EMAIL', 'ADMIN_PASSWORD'], { log: false }).then((env) => {
    const email = env['ADMIN_EMAIL'] as string | undefined;
    const password = env['ADMIN_PASSWORD'] as string | undefined;
    if (!email || !password) {
      throw new Error(
        'Faltan las credenciales del administrador: crea frontend/cypress.env.json con ADMIN_EMAIL y ADMIN_PASSWORD ' +
          '(o define CYPRESS_ADMIN_EMAIL / CYPRESS_ADMIN_PASSWORD).',
      );
    }
    return { email, password };
  });
});

Cypress.Commands.add('loginByUi', (email: string, password: string) => {
  cy.visit('/login');
  cy.get('input[formcontrolname="email"]').clear().type(email);
  cy.get('input[formcontrolname="password"]').clear().type(password, { log: false });
  cy.contains('button[type="submit"]', 'Iniciar sesión').click();
});

Cypress.Commands.add('loginAsAdmin', () => {
  cy.session(
    'admin',
    () => {
      cy.adminCredentials().then(({ email, password }) => cy.loginByUi(email, password));
      cy.location('pathname').should('eq', '/admin');
    },
    {
      validate: () => {
        cy.window().its('localStorage').invoke('getItem', 'activate_token').should('be.a', 'string');
      },
      cacheAcrossSpecs: true,
    },
  );
});

Cypress.Commands.add('adminToken', () => {
  return cy.adminCredentials().then(({ email, password }) =>
    cy
      .request({ method: 'POST', url: '/api/login', body: { email, password }, log: false })
      .its('body.token')
      .then((token) => token as string),
  );
});

export {};
