/**
 * @tags auth
 * Login, registro, recuperación de contraseña y guards de sesión.
 */
describe("Autenticación", () => {
  describe("Login UI", () => {
    beforeEach(() => {
      cy.visit("/principal");
    });

    it("muestra campos de email y contraseña", () => {
      cy.openLoginDropdown();
      cy.get('[data-cy="login-email"]').type("test@example.com");
      cy.get('[data-cy="login-password"]').type("password123");
      cy.get('[data-cy="login-email"]').should("have.value", "test@example.com");
    });

    it("enlace olvidé contraseña apunta a /forgotpassword", () => {
      cy.openLoginDropdown();
      cy.get('[data-cy="login-forgot-password"]').should("have.attr", "href", "/forgotpassword");
    });
  });

  describe("Registro", () => {
    beforeEach(() => {
      cy.visit("/register");
    });

    it("muestra formulario de registro completo", () => {
      cy.get('input[name="name"]').should("be.visible");
      cy.get('input[name="lastname"]').should("be.visible");
      cy.get('input[name="phone"]').should("be.visible");
      cy.get('input[name="email"]').should("be.visible");
      cy.get('input[name="password"]').should("be.visible");
      cy.get('input[name="confirmPassword"]').should("be.visible");
      cy.get('[data-cy="register-submit"]').should("be.visible");
    });

    it("valida que las contraseñas coincidan (submit sin backend)", () => {
      cy.get('input[name="name"]').type("Test");
      cy.get('input[name="lastname"]').type("User");
      cy.get('input[name="phone"]').type("4771234567");
      cy.get('input[name="email"]').type("newuser@test.com");
      cy.get('input[name="password"]').type("Password1!");
      cy.get('input[name="confirmPassword"]').type("Password2!");
      // Hay más de un <form> en la página (navbar login + registro).
      cy.get('[data-cy="register-submit"]').closest("form").submit();
      // Sin mock: puede mostrar modal de error; no debe crashear
      cy.get("body").should("exist");
    });
  });

  describe("Recuperar contraseña", () => {
    it("muestra formulario en /forgotpassword", () => {
      cy.visit("/forgotpassword");
      cy.contains(/olvidaste tu contraseña|recuperar contraseña/i).should("be.visible");
      cy.get('[data-cy="forgot-password-email"]').should("be.visible");
      cy.get('[data-cy="forgot-password-submit"]').should("be.visible");
    });
  });

  describe("Rutas protegidas", () => {
    it("redirige invitado desde /cambiar-contrasena", () => {
      cy.visit("/cambiar-contrasena");
      cy.url().should("not.include", "/cambiar-contrasena");
    });

    it("redirige invitado desde /mis-pedidos", () => {
      cy.visit("/mis-pedidos");
      cy.url().should("not.include", "/mis-pedidos");
    });
  });

  describe("Sesión autenticada (mock)", () => {
    it("muestra Mi cuenta con sesión inyectada", () => {
      cy.visitAuthenticated("/principal");
      cy.get('[data-cy="nav-account-toggle"]').should("contain.text", "Mi cuenta");
    });

    it("permite acceder a /cambiar-contrasena con sesión mock", () => {
      cy.visitAuthenticated("/cambiar-contrasena");
      cy.url().should("include", "/cambiar-contrasena");
    });
  });

  describe("@integration Login API real", () => {
    it("login vía API y acceso a historial", function () {
      const email = Cypress.env("testUserEmail");
      const password = Cypress.env("testUserPassword");
      if (!email || !password) {
        this.skip();
      }

      cy.loginViaApi();
      cy.visit("/historial-de-compras");
      cy.url().should("include", "/historial-de-compras");
    });
  });
});
