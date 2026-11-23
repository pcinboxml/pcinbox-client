/**
 * @tags cart, favorites, smoke
 * Fallo de carga ≠ lista vacía (favoritos; carrito ya no tiene página /ordenes).
 */
describe("Smoke — carrito/favoritos listError", () => {
  beforeEach(() => {
    cy.stubCatalogApis();

    const payload = Cypress.Buffer.from(
      JSON.stringify({
        idUser: "1",
        rol: "customer",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64");
    cy.setAuthSession({ token: `e30.${payload}.signature` });
  });

  it("/ordenes ya no es página de carrito: redirige a principal", () => {
    cy.visit("/ordenes");
    cy.url({ timeout: 15000 }).should("include", "/principal");
    cy.get("body").should("be.visible");
  });

  it("/favorites muestra error + Reintentar si getFavorites falla", () => {
    cy.intercept("GET", "**/favorites/getFavoritesUser*", {
      statusCode: 500,
      body: { message: "fallo forzado favorites" },
    }).as("getFavoritesFail");

    cy.visit("/favorites");
    cy.wait("@getFavoritesFail");
    cy.get('[data-cy="favorites-list-error"]', { timeout: 15000 }).should(
      "be.visible",
    );
    cy.get('[data-cy="favorites-list-retry"]').should("be.visible");
  });
});
