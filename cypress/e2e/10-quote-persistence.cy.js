const cart = [
  {
    idProduct: 1001,
    name: "Gabinete E2E Test",
    description: "Cotización",
    price: 1500,
    quantity: 1,
    stock: 10,
    providerId: 2,
    storeId: 1,
  },
];

function visitQuotePage({ authenticated = true, mode = "cart" } = {}) {
  cy.visit("/confirma-productos", {
    timeout: 120000,
    onBeforeLoad(win) {
      if (authenticated) {
        const payload = win.btoa(
          JSON.stringify({
            email: "e2e@test.pcinbox.com",
            idUser: "1",
            exp: Math.floor(Date.now() / 1000) + 3600,
          }),
        );
        win.localStorage.setItem("token", `header.${payload}.signature`);
        win.localStorage.setItem("idUser", "1");
        win.localStorage.setItem("email", "e2e@test.pcinbox.com");
        win.localStorage.setItem("authGoogle", "false");
      }
      if (mode === "buy_now") {
        win.localStorage.setItem(
          "buyNowProduct",
          JSON.stringify({ ...cart[0], idProduct: "1001" }),
        );
      } else {
        win.localStorage.setItem("dataCart", JSON.stringify(cart));
        win.localStorage.setItem(
          "dataCartStorage",
          JSON.stringify(
            cart.map(({ idProduct, quantity, storeId, providerId }) => ({
              idProduct,
              quantity,
              storeId,
              providerId,
            })),
          ),
        );
      }
      win.localStorage.setItem("checkout_mode", mode);
      win.localStorage.setItem("checkout_step", "0");
      win.localStorage.setItem("name", "Cliente");
      win.localStorage.setItem("lastname", "E2E");
    },
  });
  cy.get('[data-cy="checkout-generate-quote"]', { timeout: 30000 }).should(
    "be.enabled",
  );
  cy.get("body").then(($body) => {
    if ($body.text().includes("Network Error")) {
      cy.contains("button", "Aceptar").click();
    }
  });
}

describe("Persistencia obligatoria de cotizaciones", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/user/**", {
      statusCode: 200,
      body: { ok: true, data: { phone: "5555555555" } },
    });
    cy.stubCatalogApis();
    cy.stubCartApis();
    cy.stubCheckoutDraftApis();
  });

  it("impide generar cotizaciones sin iniciar sesión", () => {
    cy.intercept("POST", "**/cotizaciones").as("saveQuote");
    visitQuotePage({ authenticated: false, mode: "buy_now" });

    cy.get('[data-cy="checkout-generate-quote"]').click();
    cy.contains("Sesión requerida").should("be.visible");
    cy.contains("Inicia sesión para generar y guardar una cotización.").should(
      "be.visible",
    );
    cy.get("@saveQuote.all").should("have.length", 0);
    cy.contains("button", "Aceptar").click();
  });

  it("guarda el PDF de un usuario autenticado antes de descargarlo", () => {
    cy.intercept("POST", "**/cotizaciones", {
      statusCode: 201,
      body: { ok: true },
    }).as("saveQuote");
    visitQuotePage({ mode: "buy_now" });
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("downloadQuote");
    });

    cy.get('[data-cy="checkout-generate-quote"]').click();

    cy.wait("@saveQuote", { timeout: 30000 }).then(({ request }) => {
      expect(request.headers["idempotency-key"]).to.match(
        /^\d{13}$/,
      );
      expect(request.headers["content-type"]).to.include("multipart/form-data");
    });
    cy.get("@downloadQuote").should("have.been.calledOnce");
    cy.contains("Descarga completada").should("be.visible");
  });

  it("no descarga si el servidor no guarda el PDF", () => {
    cy.intercept("POST", "**/cotizaciones", {
      statusCode: 500,
      body: { message: "No disponible" },
    }).as("saveQuoteFailure");
    visitQuotePage();
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("downloadQuote");
    });

    cy.get('[data-cy="checkout-generate-quote"]').click();

    cy.wait("@saveQuoteFailure", { timeout: 30000 });
    cy.get("@downloadQuote").should("not.have.been.called");
    cy.contains("No se pudo guardar la cotización").should("be.visible");
  });

  it("reintenta el mismo Blob con la misma clave", () => {
    let attempts = 0;
    const keys = [];
    cy.intercept("POST", "**/cotizaciones", (request) => {
      attempts += 1;
      keys.push(request.headers["idempotency-key"]);
      request.reply({
        statusCode: attempts === 1 ? 500 : 201,
        body: { ok: attempts > 1 },
      });
    }).as("saveQuoteRetry");
    visitQuotePage();
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("downloadQuote");
    });

    cy.get('[data-cy="checkout-generate-quote"]').click();
    cy.wait("@saveQuoteRetry", { timeout: 30000 });
    cy.contains("button", "Reintentar").click();
    cy.wait("@saveQuoteRetry", { timeout: 30000 });

    cy.then(() => expect(keys).to.deep.equal([keys[0], keys[0]]));
    cy.get("@downloadQuote").should("have.been.calledOnce");
  });

  it("envía el contexto de Comprar ahora", () => {
    cy.intercept("POST", "**/cotizaciones", {
      statusCode: 201,
      body: {
        ok: true,
        quota: { limit: 3, remaining: 2, resetAt: new Date().toISOString() },
      },
    }).as("saveBuyNowQuote");
    visitQuotePage({ mode: "buy_now" });
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click");
    });

    cy.get('[data-cy="checkout-generate-quote"]').click();
    cy.wait("@saveBuyNowQuote", { timeout: 30000 });
    cy.contains("Descarga completada").should("be.visible");
  });

  it("muestra el límite del servidor y no descarga la cuarta cotización", () => {
    let attempts = 0;
    cy.intercept("POST", "**/cotizaciones", (request) => {
      attempts += 1;
      request.reply(
        attempts <= 3
          ? {
              statusCode: 201,
              body: {
                ok: true,
                quota: {
                  limit: 3,
                  remaining: 3 - attempts,
                  resetAt: "2026-08-07T12:00:00.000Z",
                },
              },
            }
          : {
              statusCode: 429,
              body: {
                code: "QUOTE_LIMIT_REACHED",
                quota: {
                  limit: 3,
                  remaining: 0,
                  resetAt: "2026-08-07T12:00:00.000Z",
                },
              },
            },
      );
    }).as("limitedQuote");
    visitQuotePage({ mode: "buy_now" });
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("downloadQuote");
    });

    Cypress._.times(3, () => {
      cy.get('[data-cy="checkout-generate-quote"]').click();
      cy.wait("@limitedQuote", { timeout: 30000 });
      cy.contains("button", "Aceptar").click();
    });
    cy.get('[data-cy="checkout-generate-quote"]').click();
    cy.wait("@limitedQuote", { timeout: 30000 });
    cy.get("@downloadQuote").should("have.callCount", 3);
    cy.contains("Límite de cotizaciones alcanzado").should("be.visible");
    cy.contains("productos, cantidades o sucursal").should("be.visible");
  });

  it("bloquea la solicitud duplicada", () => {
    let requests = 0;
    cy.intercept("POST", "**/cotizaciones", (request) => {
      requests += 1;
      request.reply({ statusCode: 201, delay: 500, body: { ok: true } });
    }).as("saveQuoteOnce");
    visitQuotePage();
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click");
    });

    cy.get('[data-cy="checkout-generate-quote"]').then(($button) => {
      $button[0].click();
      $button[0].click();
    });

    cy.wait("@saveQuoteOnce", { timeout: 30000 });
    cy.then(() => expect(requests).to.equal(1));
  });
});
