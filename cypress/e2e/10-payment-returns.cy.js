/**
 * @tags payment
 * Retornos de pago Mercado Pago, OpenPay y pay-end.
 */
describe("Retornos de pago", () => {
  beforeEach(() => {
    cy.setAuthSession();
  });

  describe("Mercado Pago — /estatusMP", () => {
    it("procesa retorno con payment_id mock", () => {
      cy.intercept("POST", "**/mercadopago/getPaymentById*", {
        statusCode: 200,
        body: {
          data: {
            status: "approved",
            idOrder: 100,
          },
        },
      }).as("mpStatus");

      cy.visit("/estatusMP?payment_id=12345&preference_id=abc");
      cy.wait("@mpStatus");
      cy.get("body").should("be.visible");
    });
  });

  describe("OpenPay — /estatusPay", () => {
    it("procesa retorno con id mock", () => {
      cy.intercept("POST", "**/openpay/getDataOrderOpenPay*", {
        statusCode: 200,
        body: {
          data: {
            status: "completed",
            idOrder: 100,
          },
        },
      }).as("openPayStatus");

      cy.visit("/estatusPay?id=charge_mock_123");
      cy.wait("@openPayStatus");
      cy.get("body").should("be.visible");
    });
  });

  describe("Pay end — /pay-end", () => {
    it("muestra pantalla de pago pendiente/offline", () => {
      cy.intercept("POST", "**/openpay/getDataOrderOpenPay*", {
        statusCode: 200,
        body: {
          data: {
            status: "in_progress",
            method: "store",
            reference: "REF123",
          },
        },
      }).as("payEndData");

      cy.visit("/pay-end?idOrder=100&method_pay=openpay");
      cy.get("body").should("be.visible");
    });
  });
});
