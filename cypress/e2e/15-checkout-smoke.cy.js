/**
 * @tags checkout smoke
 * Smoke del checkout: guards + error de resumen ≠ totales en $0.
 */
describe("Checkout smoke — guards y summary error", () => {
  beforeEach(() => {
    cy.stubCatalogApis();
    cy.stubCartApis();
    cy.stubCheckoutDraftApis();

    const payload = Cypress.Buffer.from(
      JSON.stringify({
        idUser: "1",
        rol: "customer",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64");
    cy.setAuthSession({ token: `e30.${payload}.signature` });

    cy.window().then((win) => {
      win.localStorage.setItem(
        "dataCart",
        JSON.stringify([
          {
            idProduct: 1001,
            name: "Gabinete Smoke Test",
            price: 1500,
            quantity: 1,
            stock: 10,
            providerId: 2,
            storeId: 1,
            width: 40,
            height: 50,
            largo: 60,
          },
        ]),
      );
      win.localStorage.setItem("checkout_mode", "cart");
      win.localStorage.setItem("checkout_step", "0");
    });
  });

  it("bloquea deep-link a /resumen sin pasos previos", () => {
    cy.window().then((win) => {
      win.localStorage.setItem("checkout_step", "0");
    });
    cy.visit("/resumen");
    cy.url().should("not.eq", `${Cypress.config("baseUrl")}/resumen`);
  });

  it("muestra error de resumen y deshabilita confirmar (no finge $0)", () => {
    cy.intercept("POST", "**/checkout/summary*", {
      statusCode: 500,
      body: { message: "fallo forzado smoke" },
    }).as("summaryFail");

    cy.window().then((win) => {
      win.localStorage.setItem("checkout_step", "3");
      win.sessionStorage.setItem(
        "checkout_ui_session",
        JSON.stringify({
          optionEnvio: { "1-2": "sucursal" },
          paymentMethod: { id: 1, name: "openpay", typeMethod: "online" },
        }),
      );
    });

    cy.visit("/resumen");
    cy.wait("@summaryFail");
    cy.get('[data-cy="checkout-summary-error"]', { timeout: 15000 }).should(
      "be.visible",
    );
    cy.get('[data-cy="checkout-summary-retry"]').should("be.visible");
    cy.get('[data-cy="checkout-confirm-purchase"]').should("be.disabled");
  });
});
