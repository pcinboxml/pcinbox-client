/**
 * @tags smoke, public
 * Rutas públicas, navegación principal y contenido estático accesible sin login.
 */
describe("Navegación pública", () => {
  beforeEach(() => {
    cy.stubCatalogApis();
  });

  it("carga la página principal", () => {
    cy.visit("/principal");
    cy.url().should("include", "/principal");
    cy.get("body").should("be.visible");
  });

  it("redirige o muestra home desde /", () => {
    cy.visit("/");
    cy.get("body").should("be.visible");
  });

  it("navega a PC Gamer", () => {
    cy.visit("/pc-gamer");
    cy.url().should("include", "/pc-gamer");
  });

  it("navega a Workstation", () => {
    cy.visit("/workstation");
    cy.url().should("include", "/workstation");
  });

  it("muestra enlaces legales en footer", () => {
    cy.visit("/principal");
    cy.contains("a", /términos|terminos/i).should("exist");
    cy.contains("a", /aviso de privacidad|privacidad/i).should("exist");
  });

  it("navbar muestra Ingresar para invitado", () => {
    cy.visit("/principal");
    cy.get('[data-cy="nav-account-toggle"]').should("contain.text", "Ingresar");
  });

  it("navbar abre formulario de login al hover", () => {
    cy.visit("/principal");
    cy.openLoginDropdown();
    cy.get('[data-cy="login-email"]').should("be.visible");
    cy.get('[data-cy="login-password"]').should("be.visible");
    cy.get('[data-cy="login-submit"]').should("be.visible");
  });

  it("enlace a registro desde login", () => {
    cy.visit("/principal");
    cy.openLoginDropdown();
    cy.get('[data-cy="login-register"]').should("be.visible");
  });
});
