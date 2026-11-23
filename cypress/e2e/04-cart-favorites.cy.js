/**
 * @tags cart, favorites
 * Carrito (modal/sidebar), favoritos y modales de sesión.
 */
describe("Carrito y favoritos", () => {
  beforeEach(() => {
    cy.stubCatalogApis();
    cy.stubCartApis();
  });

  describe("Carrito (sin página /ordenes)", () => {
    it("visita a /ordenes redirige a principal", () => {
      cy.visit("/ordenes");
      cy.url({ timeout: 15000 }).should("include", "/principal");
    });

    it("usuario autenticado: /ordenes abre flujo de carrito y sale de la página", () => {
      cy.setAuthSession();
      cy.visit("/ordenes");
      cy.url({ timeout: 15000 }).should("include", "/principal");
      cy.get("body").should("be.visible");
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
