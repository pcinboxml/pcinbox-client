/**
 * @tags checkout delivery-reconfig stress
 * Martillea el flujo de bloques nuevos muchas veces para cazar
 * crashes, bucles, saturación de modales o redirects incorrectos.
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

function makeBlockProduct(index) {
  return {
    idProduct: 3000 + index,
    name: `Producto bloque E2E ${index}`,
    price: 1000 + index,
    quantity: 1,
    stock: 10,
    providerId: 10 + index,
    storeId: 20 + index,
    width: 10,
    height: 10,
    largo: 10,
  };
}

function draftForConfigured(products) {
  const first = products[0];
  const key = `${first.storeId || "null"}-${first.providerId}`;
  return {
    checkoutMode: "cart",
    checkoutStep: 2,
    deliveryGroups: {
      [key]: {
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
}

function seedCart(win, products, step = 2) {
  win.localStorage.setItem("dataCart", JSON.stringify(products));
  win.localStorage.setItem("dataCartStorage", JSON.stringify(products));
  win.localStorage.setItem("checkout_mode", "cart");
  win.localStorage.setItem("checkout_step", String(step));
  win.sessionStorage.setItem("checkout_mode_session", "cart");
  win.sessionStorage.setItem("checkout_step_session", String(step));

  const first = products[0];
  const configuredKey = `${first.storeId || "null"}-${first.providerId}`;
  win.sessionStorage.setItem(
    "checkout_ui_session",
    JSON.stringify({
      optionEnvio: { [configuredKey]: "sucursal" },
      addressByStore: { [configuredKey]: 0 },
      seguroEnvioRequired: { [configuredKey]: "no" },
    }),
  );
  win.localStorage.setItem(
    "checkout_products_snapshot",
    JSON.stringify([
      {
        idProduct: first.idProduct,
        quantity: 1,
        storeId: first.storeId,
        providerId: first.providerId,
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

function stubApis(products) {
  const draft = draftForConfigured(products);
  cy.stubCatalogApis();
  cy.stubCartApis();
  cy.stubCheckoutDraftApis();

  cy.intercept("GET", "**/cart/getCart*", {
    statusCode: 200,
    body: { data: products },
  }).as("getCartStress");

  cy.intercept("GET", "**/checkout/getDraft*", {
    statusCode: 200,
    body: { data: draft },
  }).as("getDraftStress");

  cy.intercept("POST", "**/checkout/saveDraft*", (req) => {
    req.reply({
      statusCode: 200,
      body: {
        data: {
          ...draft,
          ...(req.body || {}),
          checkoutStep: req.body?.checkoutStep ?? draft.checkoutStep,
        },
      },
    });
  }).as("saveDraftStress");
}

function visitSeeded(path, products, step = 2) {
  cy.setAuthSession();
  cy.visit(path, {
    onBeforeLoad(win) {
      applyPendingAuth(win);
      seedCart(win, products, step);
    },
  });
}

const ACTIONS = ["confirm", "cancel", "backdrop"];
const CYCLES = 10;

describe("Checkout — stress reconfig bloques nuevos", () => {
  let appErrors = [];

  beforeEach(() => {
    appErrors = [];
    cy.on("uncaught:exception", (err) => {
      appErrors.push(String(err?.message || err));
      // Fallar el test solo al assert final del ciclo
      return false;
    });
  });

  it(`repite ${CYCLES} veces modal → opciones sin crash ni bucle`, () => {
    const failures = [];

    for (let i = 0; i < CYCLES; i += 1) {
      const extraBlocks = 1 + (i % 3);
      const products = [
        PRODUCT_A,
        ...Array.from({ length: extraBlocks }, (_, j) =>
          makeBlockProduct(i * 10 + j + 1),
        ),
      ];
      const action = ACTIONS[i % ACTIONS.length];
      const entryPath = i % 2 === 0 ? "/forma-de-pago" : "/resumen";
      const step = entryPath === "/resumen" ? 3 : 2;
      const firstNew = products[1];
      const focusKey = `${firstNew.storeId || "null"}-${firstNew.providerId}`;

      stubApis(products);
      visitSeeded(entryPath, products, step);

      cy.get('[data-cy="modal-confirm"]', { timeout: 15000 }).should("exist");
      cy.get('[data-cy="app-modal"]').should("have.length", 1);
      cy.get('[role="dialog"]').should("have.length", 1);

      if (action === "confirm") {
        cy.get('[data-cy="modal-confirm"]').click({ force: true });
      } else if (action === "cancel") {
        cy.get('[data-cy="modal-cancel"]').click({ force: true });
      } else {
        cy.get('[data-cy="modal-backdrop"]').click({ force: true });
      }

      cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
      cy.url().should("not.include", "/confirma-productos");
      cy.url().should("not.include", "/forma-de-pago");
      cy.url().should("not.include", "/resumen");

      cy.get(`[data-cy="delivery-group-${focusKey}"]`, { timeout: 15000 })
        .should("exist")
        .and("have.attr", "data-highlighted", "true");
      cy.get('[data-cy="delivery-group-focus-badge"]').should("exist");

      cy.get('[data-cy="app-modal"]').should("not.exist");

      cy.then(() => {
        if (appErrors.length) {
          failures.push(
            `ciclo ${i + 1} uncaught: ${appErrors.slice(-3).join(" | ")}`,
          );
          appErrors = [];
        }
      });
    }

    cy.then(() => {
      expect(failures, failures.join("\n")).to.deep.equal([]);
    });
  });

  it("simula agregar un 2º y 3º bloque en ráfaga sin saturar modales", () => {
    let products = [PRODUCT_A, makeBlockProduct(1)];
    stubApis(products);
    visitSeeded("/forma-de-pago", products, 2);

    cy.get('[data-cy="modal-confirm"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="app-modal"]').should("have.length", 1);
    cy.get('[data-cy="modal-confirm"]').click({ force: true });
    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");

    products = [PRODUCT_A, makeBlockProduct(1), makeBlockProduct(2)];
    stubApis(products);
    visitSeeded("/forma-de-pago", products, 2);

    cy.get('[data-cy="modal-confirm"]', { timeout: 15000 }).should("exist");
    cy.wait(1200);
    cy.get('[data-cy="app-modal"]').should("have.length", 1);
    cy.get('[role="dialog"]').should("have.length", 1);

    cy.get('[data-cy="modal-cancel"]').click({ force: true });
    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");

    cy.get('[data-cy="delivery-group-21-11"]').should(
      "have.attr",
      "data-highlighted",
      "true",
    );
    cy.get('[data-cy="delivery-group-22-12"]').should(
      "have.attr",
      "data-highlighted",
      "true",
    );

    cy.then(() => {
      expect(appErrors, appErrors.join(" | ")).to.deep.equal([]);
    });
  });

  it("12 visitas a /opciones-entrega con bloque nuevo no abren modal ni crashean", () => {
    const products = [PRODUCT_A, makeBlockProduct(99)];
    stubApis(products);

    for (let i = 0; i < 12; i += 1) {
      visitSeeded("/opciones-entrega", products, 1);
      cy.url().should("include", "/opciones-entrega");
      cy.get('[data-cy="delivery-group-119-109"]', { timeout: 15000 }).should(
        "exist",
      );
      cy.get('[data-cy="app-modal"]').should("not.exist");
      cy.get("body").should("be.visible");
      cy.then(() => {
        expect(
          appErrors,
          `visita ${i + 1}: ${appErrors.join(" | ")}`,
        ).to.deep.equal([]);
      });
    }
  });
});
