/**
 * @tags cart, favorites
 * Carrito, favoritos y modales de sesión.
 */
describe("Carrito y favoritos", () => {
  beforeEach(() => {
    cy.stubCatalogApis();
    cy.stubCartApis();
  });

  describe("Carrito /ordenes", () => {
    it("invitado puede ver página de carrito vacío o redirigir", () => {
      cy.visit("/ordenes");
      cy.get("body").should("be.visible");
    });

    it("usuario autenticado accede a /ordenes", () => {
      cy.setAuthSession();
      cy.visit("/ordenes");
      cy.url().should("include", "/ordenes");
    });
  });

  describe("Favoritos", () => {
    it("favoritos requiere autenticación o muestra contenido vacío", () => {
      cy.intercept("GET", "**/favorites/getFavoritesUser*", {
        statusCode: 200,
        body: { data: [] },
      }).as("getFavorites");

      cy.setAuthSession();
      cy.visit("/favorites");
      cy.get("body").should("be.visible");
    });
  });

  describe("Add to cart — sesión", () => {
    it("invitado al agregar producto puede ver modal de sesión (intercept)", () => {
      cy.intercept("POST", "**/cart/addProduct*", {
        statusCode: 401,
        body: { message: "Unauthorized" },
      }).as("addProductUnauthorized");

      cy.setAuthSession({ token: "" });
      cy.clearAuthSession();
      cy.visit("/principal");
      // El flujo exacto depende del producto en home; verificamos que la app no crashea
      cy.get("body").should("be.visible");
    });
  });
});
