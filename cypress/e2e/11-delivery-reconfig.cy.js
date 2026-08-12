/**
 * @tags checkout delivery-reconfig
 * Bloques nuevos → modal → /opciones-entrega (nunca /confirma-productos) + highlight.
 */

const PRODUCT_A = {
  idProduct: 1001,
  name: "Gabinete E2E A",
  price: 1500,
  quantity: 1,
  stock: 10,
  providerId: 2,
  storeId: 1,
  width: 40,
  height: 50,
  largo: 60,
};

const PRODUCT_B = {
  idProduct: 2002,
  name: "Monitor E2E B",
  price: 3200,
  quantity: 1,
  stock: 8,
  providerId: 3,
  storeId: 5,
  width: 20,
  height: 30,
  largo: 40,
};

const DRAFT_ONLY_A = {
  checkoutMode: "cart",
  checkoutStep: 2,
  deliveryGroups: {
    "1-2": {
      shipping_method: "sucursal",
      idAddress: null,
      wantsInsurance: "no",
    },
  },
  paymentMethod: {
    id: 6,
    name: "Mercado Pago",
    typeMethod: "mercadopago",
  },
};

function seedCheckoutWithNewBlock(win) {
  win.localStorage.setItem("dataCart", JSON.stringify([PRODUCT_A, PRODUCT_B]));
  win.localStorage.setItem(
    "dataCartStorage",
    JSON.stringify([PRODUCT_A, PRODUCT_B]),
  );
  win.localStorage.setItem("checkout_mode", "cart");
  win.localStorage.setItem("checkout_step", "2");
  win.sessionStorage.setItem("checkout_mode_session", "cart");
  win.sessionStorage.setItem("checkout_step_session", "2");
  win.sessionStorage.setItem(
    "checkout_ui_session",
    JSON.stringify({
      optionEnvio: { "1-2": "sucursal" },
      addressByStore: { "1-2": 0 },
      seguroEnvioRequired: { "1-2": "no" },
    }),
  );
  win.localStorage.setItem(
    "checkout_products_snapshot",
    JSON.stringify([
      {
        idProduct: PRODUCT_A.idProduct,
        quantity: 1,
        storeId: PRODUCT_A.storeId,
        providerId: PRODUCT_A.providerId,
      },
    ]),
  );
  win.sessionStorage.removeItem("checkout_reconfig_prompt_sig");
  win.sessionStorage.removeItem("checkout_reconfig_prompt_ts");
  win.sessionStorage.removeItem("checkout_delivery_focus_keys");
}

function applyPendingAuth(win) {
  const pending = Cypress.env("pendingAuthSession");
  if (!pending) return;
  win.localStorage.setItem("token", pending.token);
  win.localStorage.setItem("idUser", pending.idUser);
  win.localStorage.setItem("email", pending.email);
  win.localStorage.setItem("name", pending.name);
  win.localStorage.setItem("lastname", pending.lastname);
  win.localStorage.setItem("authGoogle", pending.authGoogle);
}

function stubReconfigApis() {
  cy.stubCatalogApis();
  cy.stubCartApis();
  cy.stubCheckoutDraftApis();

  cy.intercept("GET", "**/cart/getCart*", {
    statusCode: 200,
    body: { data: [PRODUCT_A, PRODUCT_B] },
  }).as("getCartReconfig");

  cy.intercept("GET", "**/checkout/getDraft*", {
    statusCode: 200,
    body: { data: DRAFT_ONLY_A },
  }).as("getDraftReconfig");

  cy.intercept("POST", "**/checkout/saveDraft*", (req) => {
    req.reply({
      statusCode: 200,
      body: {
        data: {
          ...DRAFT_ONLY_A,
          ...(req.body || {}),
          checkoutStep: req.body?.checkoutStep ?? DRAFT_ONLY_A.checkoutStep,
        },
      },
    });
  }).as("saveDraftReconfig");
}

function visitWithReconfigSeed(path, tweak) {
  cy.setAuthSession();
  cy.visit(path, {
    onBeforeLoad(win) {
      applyPendingAuth(win);
      seedCheckoutWithNewBlock(win);
      if (typeof tweak === "function") tweak(win);
    },
  });
}

describe("Checkout — reconfiguración por bloques nuevos", () => {
  beforeEach(() => {
    stubReconfigApis();
  });

  it("en /forma-de-pago muestra modal y Aceptar va a /opciones-entrega (no confirma)", () => {
    visitWithReconfigSeed("/forma-de-pago");

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="app-modal"]').should(
      "contain.text",
      "Configuración de entrega requerida",
    );

    cy.get('[data-cy="modal-confirm"]').click();

    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");
    cy.url().should("not.include", "/forma-de-pago");

    cy.get('[data-cy="delivery-group-5-3"]', { timeout: 15000 })
      .should("exist")
      .and("have.attr", "data-highlighted", "true");
    cy.get('[data-cy="delivery-group-focus-badge"]').should("be.visible");
  });

  it("Cancelar del modal también redirige a /opciones-entrega", () => {
    visitWithReconfigSeed("/forma-de-pago");

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="modal-cancel"]').click();

    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");
    cy.get('[data-cy="delivery-group-5-3"]').should(
      "have.attr",
      "data-highlighted",
      "true",
    );
  });

  it("click fuera (backdrop) también redirige a /opciones-entrega", () => {
    visitWithReconfigSeed("/resumen", (win) => {
      win.localStorage.setItem("checkout_step", "3");
      win.sessionStorage.setItem("checkout_step_session", "3");
    });

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="modal-backdrop"]').click({ force: true });

    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");
    cy.get('[data-cy="delivery-group-focus-badge"]').should("be.visible");
  });

  it("no satura: un solo modal aunque el guard revalúe", () => {
    visitWithReconfigSeed("/forma-de-pago");

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="app-modal"]').should("have.length", 1);

    cy.wait(1200);
    cy.get('[data-cy="app-modal"]').should("have.length", 1);
    cy.get('[role="dialog"]').should("have.length", 1);
  });

  it("deep-link a /resumen con step atrás no termina en /confirma-productos", () => {
    visitWithReconfigSeed("/resumen", (win) => {
      win.localStorage.setItem("checkout_step", "0");
      win.sessionStorage.setItem("checkout_step_session", "0");
    });

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="modal-confirm"]').click();

    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");
  });

  it("en /opciones-entrega no abre modal de reconfig (usuario ya está configurando)", () => {
    visitWithReconfigSeed("/opciones-entrega", (win) => {
      win.localStorage.setItem("checkout_step", "1");
      win.sessionStorage.setItem("checkout_step_session", "1");
    });

    cy.url().should("include", "/opciones-entrega");
    cy.get('[data-cy="delivery-group-5-3"]', { timeout: 15000 }).should(
      "exist",
    );
    cy.get('[data-cy="app-modal"]').should("not.exist");
  });
});
