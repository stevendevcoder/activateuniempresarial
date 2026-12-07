/**
 * HU: Como trabajador quiero consultar mis pausas y rutinas desde el portal.
 *
 * El trabajador se crea por la API con el token del administrador para que la
 * prueba no dependa de datos existentes.
 */
describe('Portal del trabajador', () => {
  const stamp = Date.now();
  const worker = {
    name: 'Prueba Cypress',
    email: `cypress.${stamp}@uniempresarial.edu.co`,
    password: `Cy${stamp}`,
  };

  before(() => {
    cy.adminToken().then((token) => {
      cy.request({
        method: 'POST',
        url: '/api/users',
        headers: { Authorization: `Bearer ${token}` },
        body: { name: worker.name, email: worker.email, password: worker.password, status: 1, idRole: 2, idArea: 1 },
      })
        .its('status')
        .should('eq', 201);
    });
  });

  beforeEach(() => {
    cy.session('trabajador', () => {
      cy.loginByUi(worker.email, worker.password);
      cy.location('pathname').should('eq', '/app');
    });
  });

  it('entra a su portal y lo saluda por su nombre', () => {
    cy.visit('/app');
    cy.contains('h1', 'Prueba').should('be.visible');
  });

  it('consulta sus rutinas, su jornada y su perfil', () => {
    cy.visit('/app/rutinas');
    cy.location('pathname').should('eq', '/app/rutinas');
    cy.visit('/app/pausas');
    cy.location('pathname').should('eq', '/app/pausas');
    cy.visit('/app/perfil');
    cy.contains(worker.email).should('exist');
  });

  it('no puede entrar al panel del administrador', () => {
    cy.visit('/admin');
    cy.location('pathname').should('eq', '/app');
  });

  it('el backend le niega la analítica global (control de acceso por rol)', () => {
    cy.window()
      .its('localStorage')
      .invoke('getItem', 'activate_token')
      .then((token) => {
        cy.request({
          url: '/api/analytics/summary',
          headers: { Authorization: `Bearer ${token}` },
          failOnStatusCode: false,
        })
          .its('status')
          .should('eq', 403);
      });
  });
});
