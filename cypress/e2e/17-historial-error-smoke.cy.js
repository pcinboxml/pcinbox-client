/**
 * @tags historial, mis-compras, reservas, smoke
 * Fallo de carga ≠ lista vacía (mis compras / historial / reservas).
 */
describe("Smoke — historiales listError", () => {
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

  it("/mis-compras muestra error + Reintentar si historySales falla", () => {
    cy.intercept("GET", "**/sales/historySalesByUser*", {
      statusCode: 500,
      body: { message: "fallo forzado mis-compras" },
    }).as("misComprasFail");

    cy.visit("/mis-compras");
    cy.wait("@misComprasFail");
    cy.get('[data-cy="mis-compras-list-error"]', { timeout: 15000 }).should(
      "be.visible",
    );
    cy.get('[data-cy="mis-compras-list-retry"]').should("be.visible");
  });

  it("/historial-de-compras muestra error + Reintentar si filterSales falla", () => {
    cy.intercept("POST", "**/sales/filterSales*", {
      statusCode: 500,
      body: { message: "fallo forzado historial" },
    }).as("historialFail");

    cy.visit("/historial-de-compras");
    cy.wait("@historialFail");
    cy.get('[data-cy="historial-compras-list-error"]', {
      timeout: 15000,
    }).should("be.visible");
    cy.get('[data-cy="historial-compras-list-retry"]').should("be.visible");
    cy.contains(/No hay compras para mostrar/i).should("not.exist");
  });

  it("/reservas/historial muestra error + Reintentar si getUserReservations falla", () => {
    cy.intercept("GET", "**/reservas/getUserReservations*", {
      statusCode: 500,
      body: { message: "fallo forzado reservas" },
    }).as("reservasFail");

    cy.visit("/reservas/historial");
    cy.wait("@reservasFail");
    cy.get('[data-cy="reservas-historial-list-error"]', {
      timeout: 15000,
    }).should("be.visible");
    cy.get('[data-cy="reservas-historial-list-retry"]').should("be.visible");
    cy.contains(/No tienes reservaciones/i).should("not.exist");
  });
});
