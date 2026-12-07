/**
 * HU: Como administrador quiero gestionar las áreas y navegar el panel para
 * configurar las pausas activas de la institución.
 */
describe('Panel del administrador', () => {
  beforeEach(() => {
    cy.loginAsAdmin();
  });

  it('inicia sesión por la interfaz y llega al panel administrativo', () => {
    cy.visit('/admin');
    cy.contains('h1', 'Panel administrativo').should('be.visible');
  });

  it('navega entre las secciones del menú principal', () => {
    cy.visit('/admin');
    const nav = () => cy.get('nav[aria-label="Navegación principal"]');
    nav().contains('a', 'Trabajadores').click();
    cy.location('pathname').should('eq', '/admin/trabajadores');
    nav().contains('a', 'Áreas').click();
    cy.location('pathname').should('eq', '/admin/areas');
    nav().contains('a', 'Rutinas').click();
    cy.location('pathname').should('eq', '/admin/rutinas');
    nav().contains('a', 'Cronogramas').click();
    cy.location('pathname').should('eq', '/admin/cronogramas');
  });

  it('crea, consulta y elimina (borrado lógico) un área con confirmación', () => {
    const name = `Área Cypress ${Date.now()}`;
    cy.intercept('GET', '/api/areas').as('listar');
    cy.intercept('POST', '/api/areas').as('crear');
    cy.intercept('DELETE', '/api/areas/*').as('eliminar');

    cy.visit('/admin/areas');
    cy.wait('@listar');
    cy.contains('h1', 'Áreas').should('be.visible');

    // Registro (el botón Guardar permanece deshabilitado hasta que el formulario es válido)
    cy.contains('button', 'Nueva Área').click();
    cy.contains('button', 'Guardar Área').should('be.disabled');
    cy.get('input[formcontrolname="name"]').type(name);
    cy.get('textarea[formcontrolname="description"]').type('Creada por la prueba funcional de Cypress');
    cy.contains('button', 'Guardar Área').should('be.enabled').click();
    cy.wait('@crear').its('response.statusCode').should('eq', 201);
    cy.wait('@listar');
    cy.get('input[formcontrolname="name"]').should('not.exist');

    // Consulta: el buscador filtra la nueva tarjeta
    cy.get('input[placeholder^="Buscar departamento"]').clear().type(name);
    cy.contains('article', name).should('be.visible');
    cy.get('article').should('have.length', 1);

    // Eliminación con diálogo de confirmación
    cy.contains('article', name).find('button[title="Eliminar área"]').click();
    cy.contains(`¿Eliminar el área ${name}?`).should('be.visible');
    cy.contains('button', /^\s*Eliminar\s*$/).click();
    cy.wait('@eliminar').its('response.statusCode').should('be.oneOf', [200, 204]);
    // El backend aplica borrado lógico: el área queda inactiva y deja de ofrecerse
    cy.contains('article', name).should('contain.text', 'Inactiva');
  });

  it('cierra la sesión y vuelve a proteger el panel', () => {
    cy.visit('/admin');
    cy.get('button[aria-label="Cerrar sesión"]').filter(':visible').first().click();
    cy.location('pathname').should('eq', '/login');
    cy.visit('/admin');
    cy.location('pathname').should('eq', '/login');
  });
});
