/**
 * @tags cart, favorites, smoke
 * Fallo de carga ≠ lista vacía (carrito página + favoritos).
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

  it("/ordenes muestra error + Reintentar si getCart falla (no vacío fingido)", () => {
    cy.intercept("GET", "**/cart/getCart*", {
      statusCode: 500,
      body: { message: "fallo forzado cart" },
    }).as("getCartFail");

    cy.visit("/ordenes");
    cy.wait("@getCartFail");
    cy.get('[data-cy="cart-page-list-error"]', { timeout: 15000 }).should(
      "be.visible",
    );
    cy.get('[data-cy="cart-page-list-retry"]').should("be.visible");
    cy.contains(/carrito está vacío/i).should("not.exist");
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
