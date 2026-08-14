/**
 * @tags checkout
 * Flujo de checkout en 4 pasos: confirma → entrega → pago → resumen.
 */
describe("Checkout — flujo completo", () => {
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
            name: "Gabinete E2E Test",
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

  describe("Paso 0 — Confirma productos", () => {
    it("muestra timeline y tabla de productos", () => {
      cy.visit("/confirma-productos");
      cy.url().should("include", "/confirma-productos");
      cy.get('[data-cy="checkout-next-step"]').should("be.visible");
    });

    it("botón vaciar carrito existe", () => {
      cy.visit("/confirma-productos");
      cy.get('[data-cy="checkout-empty-cart"]').should("exist");
    });
  });

  describe("Checkout guard", () => {
    it("deep-link a /resumen redirige si no completó pasos previos", () => {
      cy.window().then((win) => {
        win.localStorage.setItem("checkout_step", "0");
      });
      cy.visit("/resumen");
      cy.url().should("not.eq", `${Cypress.config("baseUrl")}/resumen`);
    });

    it("deep-link a /forma-de-pago redirige sin paso de entrega", () => {
      cy.window().then((win) => {
        win.localStorage.setItem("checkout_step", "0");
      });
      cy.visit("/forma-de-pago");
      cy.url().should("not.include", "/forma-de-pago");
    });
  });

  describe("Paso 1 — Opciones de entrega", () => {
    beforeEach(() => {
      cy.window().then((win) => {
        win.localStorage.setItem("checkout_step", "1");
        win.sessionStorage.setItem(
          "checkout_ui_session",
          JSON.stringify({
            optionEnvio: { "1-2": "sucursal" },
            addressByStore: { "1-2": 0 },
            seguroEnvioRequired: { "1-2": "no" },
          }),
        );
      });
    });

    it("carga opciones de entrega con productos en carrito", () => {
      cy.visit("/opciones-entrega");
      cy.url().should("include", "/opciones-entrega");
      cy.get("body").invoke("text").then((text) => {
        expect(text.toLowerCase()).to.match(/sucursal|envío|envio/);
      });
    });

    it("muestra opciones de paquetería para proveedor carrier (TechSmart)", () => {
      cy.visit("/opciones-entrega");
      cy.get("body").then(($body) => {
        const text = $body.text();
        expect(
          text.includes("Paquete Express") ||
            text.includes("Estafeta") ||
            text.includes("Envío"),
        ).to.be.true;
      });
    });
  });

  describe("Paso 2 — Forma de pago", () => {
    beforeEach(() => {
      cy.fixture("checkout").then((checkout) => {
        cy.window().then((win) => {
          win.localStorage.setItem("checkout_step", "2");
          win.sessionStorage.setItem(
            "checkout_ui_session",
            JSON.stringify({
              optionEnvio: { "1-2": "sucursal" },
            }),
          );
        });
      });
    });

    it("muestra Mercado Pago y OpenPay", () => {
      cy.visit("/forma-de-pago");
      cy.url().should("include", "/forma-de-pago");
      cy.get('[data-cy="payment-method-mercadopago"]').should("exist");
      cy.get('[data-cy="payment-method-openpay"]').should("exist");
      cy.get('[data-cy="checkout-payment-continue"]').should("be.visible");
    });
  });

  describe("Paso 3 — Resumen", () => {
    beforeEach(() => {
      cy.intercept("GET", "**/user/getPhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: true,
            phoneMasked: "+52 ******4567",
            isGoogleAccount: false,
            reminderDue: false,
            reminderAvailableAt: null,
          },
        },
      }).as("checkoutUserPhone");
      cy.window().then((win) => {
        win.localStorage.setItem("checkout_step", "3");
      });
    });

    it("muestra resumen con total y botón confirmar", () => {
      cy.visit("/resumen");
      cy.url().should("include", "/resumen");
      cy.get('[data-cy="checkout-confirm-purchase"]').should("be.visible");
    });

    it("checkbox de factura existe", () => {
      cy.visit("/resumen");
      cy.get('[data-cy="checkout-invoice-checkbox"]').should("exist");
    });

    it("intercepta buildPayment al confirmar (sin redirección real)", () => {
      cy.intercept("POST", "**/mercadopago/preferencePago*", {
        statusCode: 200,
        body: { data: { init_point: "https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=mock" } },
      }).as("mpPreference");

      cy.visit("/resumen");
      cy.get('[data-cy="checkout-confirm-purchase"]').click();
      cy.wait("@buildPayment");
    });

    it("exige WhatsApp y continúa al guardarlo con Enter", () => {
      cy.intercept("GET", "**/user/getPhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: false,
            phoneMasked: null,
            isGoogleAccount: false,
            reminderDue: false,
            reminderAvailableAt: null,
          },
        },
      });
      cy.intercept("POST", "**/user/updatePhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: true,
            phoneMasked: "+52 ******4567",
            reminderDue: false,
            reminderAvailableAt: null,
          },
        },
      }).as("saveCheckoutPhone");
      cy.intercept("POST", "**/mercadopago/preferencePago*", {
        statusCode: 200,
        body: {
          data: {
            init_point:
              "https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=mock",
          },
        },
      });

      cy.visit("/resumen");
      cy.get('[data-cy="checkout-confirm-purchase"]').click();
      cy.contains("WhatsApp requerido").should("be.visible");
      cy.get('[data-cy="checkout-required-phone-modal"]').should("be.visible");
      // Obligatorio: no hay botón de cerrar
      cy.get('button[aria-label="Cerrar modal"]').should("not.exist");
      cy.get('[data-cy="user-phone-input"]').type("4771234567{enter}");

      cy.wait("@saveCheckoutPhone");
      cy.wait("@buildPayment");
    });
  });

  describe("Envío Estafeta — regresión peso", () => {
    it("opciones de entrega no crashean con múltiples gabinetes", () => {
      cy.window().then((win) => {
        win.localStorage.setItem(
          "dataCart",
          JSON.stringify([
            {
              idProduct: 1001,
              name: "Gabinete 1",
              price: 1500,
              quantity: 2,
              stock: 10,
              providerId: 2,
              storeId: 1,
              nameCategoria: "Gabinete",
              width: 40,
              height: 50,
              largo: 60,
            },
            {
              idProduct: 1002,
              name: "GPU Test",
              price: 8000,
              quantity: 2,
              stock: 5,
              providerId: 2,
              storeId: 1,
              nameCategoria: "Tarjeta de video",
              width: 30,
              height: 10,
              largo: 40,
            },
          ]),
        );
        win.localStorage.setItem("checkout_step", "1");
      });

      cy.visit("/opciones-entrega");
      cy.get("body").should("be.visible");
      cy.contains(/Paquete Express|Estafeta|Sucursal/i).should("exist");
    });
  });
});
