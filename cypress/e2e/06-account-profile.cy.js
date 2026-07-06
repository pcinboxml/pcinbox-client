/**
 * @tags account
 * Perfil, configuración y cambio de contraseña.
 */
describe("Cuenta de usuario", () => {
  beforeEach(() => {
    cy.setAuthSession();
  });

  describe("Perfil", () => {
    it("carga /perfil autenticado", () => {
      cy.intercept("GET", "**/address/hasAddressUser*", {
        statusCode: 200,
        body: { data: { data: [] } },
      }).as("addresses");

      cy.intercept("GET", "**/user/getPhotoUser*", {
        statusCode: 200,
        body: { data: null },
      }).as("photo");

      cy.visit("/perfil");
      cy.url().should("include", "/perfil");
    });
  });

  describe("Cambiar contraseña", () => {
    it("muestra formulario de cambio de contraseña", () => {
      cy.visit("/cambiar-contrasena");
      cy.url().should("include", "/cambiar-contrasena");
      cy.get("body").should("be.visible");
    });
  });

  describe("Config usuario", () => {
    it("carga /configUser", () => {
      cy.visit("/configUser");
      cy.get("body").should("be.visible");
    });
  });

  describe("Menú cuenta navbar", () => {
    it("enlaces de cuenta visibles con sesión", () => {
      cy.visit("/principal");
      cy.get('[data-cy="nav-account-toggle"]').trigger("mouseover");
      cy.contains(/Mi perfil|perfil/i).should("exist");
      cy.contains(/Mis compras|historial/i).should("exist");
    });
  });
});
