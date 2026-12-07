/**
 * HU: Como usuario quiero iniciar sesión de forma segura para acceder a mi portal.
 */
describe('Login y protección de rutas', () => {
  it('muestra la pantalla de presentación y el estado real del servicio', () => {
    cy.visit('/');
    cy.location('pathname').should('eq', '/login');
    cy.contains('h1, h2', 'Bienestar que se mueve contigo.').should('be.visible');
    cy.contains('Sistemas operativos y en línea').should('be.visible');
    cy.contains('button', 'Continuar con Google').should('be.visible');
  });

  it('valida el formulario y no deja enviarlo con datos inválidos', () => {
    const submit = () => cy.contains('button[type="submit"]', 'Iniciar sesión');
    cy.visit('/login');
    submit().should('be.disabled');

    // Los mensajes aparecen al salir de cada campo (blur)
    cy.get('input[formcontrolname="email"]').focus().blur();
    cy.contains('Ingresa un correo institucional válido.').should('be.visible');
    cy.get('input[formcontrolname="password"]').type('123').blur();
    cy.contains('La contraseña debe tener al menos 6 caracteres.').should('be.visible');

    cy.get('input[formcontrolname="email"]').type('correo-invalido');
    submit().should('be.disabled');

    cy.get('input[formcontrolname="email"]').clear().type('ana@uniempresarial.edu.co');
    cy.get('input[formcontrolname="password"]').clear().type('secreta1');
    submit().should('be.enabled');
    cy.contains('Ingresa un correo institucional válido.').should('not.exist');
  });

  it('permite mostrar y ocultar la contraseña', () => {
    cy.visit('/login');
    cy.get('input[formcontrolname="password"]').should('have.attr', 'type', 'password');
    cy.get('button[aria-label="Mostrar contraseña"]').click();
    cy.get('input[formcontrolname="password"]').should('have.attr', 'type', 'text');
  });

  it('rechaza credenciales inválidas con un mensaje claro', () => {
    cy.intercept('POST', '/api/login').as('login');
    cy.loginByUi('no.existe@uniempresarial.edu.co', 'clave-incorrecta');
    cy.wait('@login').its('response.statusCode').should('eq', 401);
    cy.contains('Credenciales inválidas').should('be.visible');
    cy.location('pathname').should('eq', '/login');
  });

  it('redirige al login al intentar entrar a rutas privadas sin sesión', () => {
    cy.visit('/admin/areas');
    cy.location('pathname').should('eq', '/login');
    cy.visit('/app/rutinas');
    cy.location('pathname').should('eq', '/login');
  });

  it('enlaza la recuperación de contraseña', () => {
    cy.visit('/login');
    cy.contains('a', '¿Olvidaste tu contraseña?').first().click();
    cy.location('pathname').should('eq', '/recuperar');
  });

  it('se adapta a la pantalla de un teléfono', () => {
    cy.viewport('iphone-x');
    cy.visit('/login');
    cy.get('input[formcontrolname="email"]').should('be.visible');
    cy.contains('button[type="submit"]', 'Iniciar sesión').should('be.visible');
  });
});
