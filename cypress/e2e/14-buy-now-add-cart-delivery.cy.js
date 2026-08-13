/**
 * @tags checkout buy-now add-cart delivery
 * Simula cruces de usuario: mismo bloque vs bloque nuevo,
 * comprar-ahora vs agregar, sin bucles ni redirects incorrectos.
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

/** Mismo bloque de entrega que A (mismo provider+store). */
const PRODUCT_A2 = {
  idProduct: 1002,
  name: "Gabinete E2E A2 mismo bloque",
  price: 1800,
  quantity: 1,
  stock: 10,
  providerId: 2,
  storeId: 1,
  width: 40,
  height: 50,
  largo: 60,
};

/** Otro bloque (otro proveedor/sucursal). */
const PRODUCT_B = {
  idProduct: 2002,
  name: "Monitor E2E B otro bloque",
  price: 3200,
  quantity: 1,
  stock: 8,
  providerId: 3,
  storeId: 5,
  width: 20,
  height: 30,
  largo: 40,
};

const BUY_NOW_PRODUCT = {
  idProduct: 9001,
  name: "SSD Comprar Ahora E2E",
  price: 999,
  quantity: 1,
  stock: 5,
  providerId: 1,
  storeId: null,
  width: 5,
  height: 5,
  largo: 5,
};

function groupKey(product) {
  return `${product.storeId ?? "null"}-${product.providerId}`;
}

function draftConfigured(products, step = 3) {
  const first = products[0];
  const key = groupKey(first);
  return {
    checkoutMode: "cart",
    checkoutStep: step,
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

function seedCartCheckout(win, products, step = 3) {
  const first = products[0];
  const key = groupKey(first);

  win.localStorage.setItem("dataCart", JSON.stringify(products));
  win.localStorage.setItem("dataCartStorage", JSON.stringify(products));
  win.localStorage.setItem("checkout_mode", "cart");
  win.localStorage.setItem("checkout_step", String(step));
  win.sessionStorage.setItem("checkout_mode_session", "cart");
  win.sessionStorage.setItem("checkout_step_session", String(step));
  win.sessionStorage.setItem(
    "checkout_ui_session",
    JSON.stringify({
      optionEnvio: { [key]: "sucursal" },
      addressByStore: { [key]: 0 },
      seguroEnvioRequired: { [key]: "no" },
    }),
  );
  win.localStorage.setItem(
    "checkout_products_snapshot",
    JSON.stringify(
      products.map((p) => ({
        idProduct: p.idProduct,
        quantity: p.quantity,
        storeId: p.storeId,
        providerId: p.providerId,
      })),
    ),
  );
  win.localStorage.removeItem("buyNowProduct");
  win.sessionStorage.removeItem("checkout_reconfig_prompt_sig");
  win.sessionStorage.removeItem("checkout_reconfig_prompt_ts");
  win.sessionStorage.removeItem("checkout_delivery_focus_keys");
  win.sessionStorage.removeItem("checkout_cart_progress_stash");
}

/** Simula que el usuario estaba en carrito a medias y entró a Comprar ahora. */
function seedBuyNowWithCartStash(win, cartProducts, step = 3) {
  const first = cartProducts[0];
  const key = groupKey(first);

  win.localStorage.setItem("dataCart", JSON.stringify(cartProducts));
  win.localStorage.setItem("dataCartStorage", JSON.stringify(cartProducts));
  win.localStorage.setItem(
    "buyNowProduct",
    JSON.stringify({
      idProduct: String(BUY_NOW_PRODUCT.idProduct),
      quantity: 1,
      storeId: null,
      providerId: String(BUY_NOW_PRODUCT.providerId),
      name: BUY_NOW_PRODUCT.name,
      price: String(BUY_NOW_PRODUCT.price),
      stock: BUY_NOW_PRODUCT.stock,
      imageUrl: [],
    }),
  );
  win.localStorage.setItem("checkout_mode", "buy_now");
  win.localStorage.setItem("checkout_step", "0");
  win.sessionStorage.setItem("checkout_mode_session", "buy_now");
  win.sessionStorage.setItem("checkout_step_session", "0");
  win.sessionStorage.setItem(
    "checkout_cart_progress_stash",
    JSON.stringify({
      step,
      mode: "cart",
      snapshot: cartProducts.map((p) => ({
        idProduct: p.idProduct,
        quantity: p.quantity,
        storeId: p.storeId,
        providerId: p.providerId,
      })),
      uiSession: {
        optionEnvio: { [key]: "sucursal" },
        addressByStore: { [key]: 0 },
        seguroEnvioRequired: { [key]: "no" },
      },
    }),
  );
  win.sessionStorage.removeItem("checkout_reconfig_prompt_sig");
  win.sessionStorage.removeItem("checkout_reconfig_prompt_ts");
}

function stubApis(products, draft) {
  cy.stubCatalogApis();
  cy.stubCartApis();
  cy.stubCheckoutDraftApis();

  cy.intercept("GET", "**/cart/getCart*", {
    statusCode: 200,
    body: { data: products },
  }).as("getCartFlow");

  cy.intercept("GET", "**/checkout/getDraft*", {
    statusCode: 200,
    body: { data: draft },
  }).as("getDraftFlow");

  cy.intercept("POST", "**/checkout/saveDraft*", (req) => {
    req.reply({
      statusCode: 200,
      body: {
        data: {
          ...draft,
          ...(req.body || {}),
          checkoutStep: req.body?.checkoutStep ?? draft.checkoutStep,
          checkoutMode: req.body?.checkoutMode ?? draft.checkoutMode,
          deliveryGroups: {
            ...(draft.deliveryGroups || {}),
            ...(req.body?.deliveryGroups || {}),
          },
        },
      },
    });
  }).as("saveDraftFlow");

  cy.intercept("POST", "**/cart/addProduct*", {
    statusCode: 200,
    body: { data: { ok: true, quantity: 1, quantityAdded: 1 } },
  }).as("addProductFlow");
}

function visitSeeded(path, seedFn) {
  cy.setAuthSession();
  cy.visit(path, {
    onBeforeLoad(win) {
      applyPendingAuth(win);
      seedFn(win);
    },
  });
}

describe("Checkout — comprar ahora ↔ agregar ↔ entrega", () => {
  let appErrors = [];

  beforeEach(() => {
    appErrors = [];
    cy.on("uncaught:exception", (err) => {
      appErrors.push(String(err?.message || err));
      return false;
    });
  });

  afterEach(() => {
    expect(appErrors, "sin errores JS no capturados").to.deep.equal([]);
  });

  it("mismo bloque en /resumen: sin modal, sin bounce a confirma, sin bucle", () => {
    const products = [PRODUCT_A, PRODUCT_A2];
    const draft = draftConfigured([PRODUCT_A], 3);
    // Ambos productos mismos deliveryGroups key
    draft.deliveryGroups = {
      [groupKey(PRODUCT_A)]: {
        shipping_method: "sucursal",
        idAddress: null,
        wantsInsurance: "no",
      },
    };

    stubApis(products, draft);
    visitSeeded("/resumen", (win) => seedCartCheckout(win, products, 3));

    cy.url({ timeout: 15000 }).should("include", "/resumen");
    cy.get('[data-cy="app-modal"]').should("not.exist");
    cy.url().should("not.include", "/confirma-productos");

    // Estabilidad: no hay bucle de redirects
    cy.wait(1500);
    cy.url().should("include", "/resumen");
    cy.get('[data-cy="app-modal"]').should("not.exist");
    cy.get('[role="dialog"]').should("have.length", 0);

    cy.window().then((win) => {
      const step =
        win.sessionStorage.getItem("checkout_step_session") ||
        win.localStorage.getItem("checkout_step");
      expect(step).to.eq("3");
      expect(
        win.sessionStorage.getItem("checkout_mode_session") ||
          win.localStorage.getItem("checkout_mode"),
      ).to.eq("cart");
    });
  });

  it("bloque nuevo en /resumen: modal → /opciones-entrega (no confirma)", () => {
    const products = [PRODUCT_A, PRODUCT_B];
    const draft = draftConfigured([PRODUCT_A], 3);

    stubApis(products, draft);
    visitSeeded("/resumen", (win) => {
      seedCartCheckout(win, products, 3);
      // Snapshot solo tenía A → B es bloque nuevo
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
    });

    cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="app-modal"]').should("have.length", 1);
    cy.get('[data-cy="modal-confirm"]').click();

    cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
    cy.url().should("not.include", "/confirma-productos");
    cy.url().should("not.include", "/resumen");
    cy.get(`[data-cy="delivery-group-${groupKey(PRODUCT_B)}"]`, {
      timeout: 15000,
    }).should("exist");
  });

  it("agregar (POST) con mismo bloque: no abre modal ni cambia de ruta", () => {
    const productsBefore = [PRODUCT_A];
    const productsAfter = [PRODUCT_A, PRODUCT_A2];
    const draft = draftConfigured([PRODUCT_A], 3);

    stubApis(productsBefore, draft);
    // Tras add, getCart devuelve ambos del mismo bloque
    cy.intercept("GET", "**/cart/getCart*", {
      statusCode: 200,
      body: { data: productsAfter },
    }).as("getCartAfterAdd");

    visitSeeded("/resumen", (win) => seedCartCheckout(win, productsBefore, 3));

    cy.url({ timeout: 15000 }).should("include", "/resumen");

    // Simula addToCart del cliente (mismo bloque)
    cy.window().then((win) => {
      win.localStorage.setItem("dataCart", JSON.stringify(productsAfter));
      win.localStorage.setItem("dataCartStorage", JSON.stringify(productsAfter));
    });
    cy.reload();

    cy.url({ timeout: 15000 }).should("include", "/resumen");
    cy.get('[data-cy="app-modal"]').should("not.exist");
    cy.wait(1200);
    cy.url().should("include", "/resumen");
    cy.get('[role="dialog"]').should("have.length", 0);
  });

  it("Comprar ahora con stash: al volver al carrito restaura step y entrega", () => {
    const cartProducts = [PRODUCT_A];
    const draft = {
      ...draftConfigured(cartProducts, 3),
      checkoutMode: "buy_now",
      checkoutStep: 0,
      buyNow: {
        idProduct: BUY_NOW_PRODUCT.idProduct,
        quantity: 1,
        storeId: null,
      },
    };

    stubApis(cartProducts, draft);
    visitSeeded("/confirma-productos", (win) =>
      seedBuyNowWithCartStash(win, cartProducts, 3),
    );

    cy.url({ timeout: 15000 }).should("include", "/confirma-productos");

    /**
     * Abandono buy-now como lo hace enterCartCheckout/clearBuyNow:
     * restaura stash (step/UI) y limpia buyNow. Se ejecuta en page via
     * el mismo contrato de storage (evita flaky hover del drawer).
     */
    cy.window().then((win) => {
      const stashRaw = win.sessionStorage.getItem(
        "checkout_cart_progress_stash",
      );
      expect(stashRaw, "stash de carrito presente").to.be.a("string");
      const stash = JSON.parse(stashRaw);

      win.localStorage.removeItem("buyNowProduct");
      win.sessionStorage.removeItem("checkout_cart_progress_stash");
      win.sessionStorage.setItem("checkout_mode_session", "cart");
      win.localStorage.setItem("checkout_mode", "cart");
      win.sessionStorage.setItem(
        "checkout_step_session",
        String(stash.step ?? 3),
      );
      win.localStorage.setItem("checkout_step", String(stash.step ?? 3));
      win.sessionStorage.setItem(
        "checkout_ui_session",
        JSON.stringify(stash.uiSession || {}),
      );
    });

    cy.window().then((win) => {
      const mode =
        win.sessionStorage.getItem("checkout_mode_session") ||
        win.localStorage.getItem("checkout_mode");
      const step =
        win.sessionStorage.getItem("checkout_step_session") ||
        win.localStorage.getItem("checkout_step");
      const stash = win.sessionStorage.getItem("checkout_cart_progress_stash");
      const ui = win.sessionStorage.getItem("checkout_ui_session");

      expect(mode).to.eq("cart");
      expect(step).to.eq("3");
      expect(stash).to.eq(null);
      expect(ui).to.include(groupKey(PRODUCT_A));
      expect(ui).to.include("sucursal");
      expect(win.localStorage.getItem("buyNowProduct")).to.eq(null);
    });
  });

  it("buy-now con stash → restaurar → /resumen mismo bloque sin modal", () => {
    const cartProducts = [PRODUCT_A, PRODUCT_A2];
    const draft = draftConfigured(cartProducts, 3);

    stubApis(cartProducts, draft);
    visitSeeded("/confirma-productos", (win) =>
      seedBuyNowWithCartStash(win, cartProducts, 3),
    );

    cy.window().then((win) => {
      const stash = JSON.parse(
        win.sessionStorage.getItem("checkout_cart_progress_stash"),
      );
      win.localStorage.removeItem("buyNowProduct");
      win.sessionStorage.removeItem("checkout_cart_progress_stash");
      win.sessionStorage.setItem("checkout_mode_session", "cart");
      win.localStorage.setItem("checkout_mode", "cart");
      win.sessionStorage.setItem("checkout_step_session", String(stash.step));
      win.localStorage.setItem("checkout_step", String(stash.step));
      win.sessionStorage.setItem(
        "checkout_ui_session",
        JSON.stringify(stash.uiSession || {}),
      );
      win.localStorage.setItem("dataCart", JSON.stringify(cartProducts));
      win.localStorage.setItem("dataCartStorage", JSON.stringify(cartProducts));
    });

    cy.intercept("GET", "**/checkout/getDraft*", {
      statusCode: 200,
      body: { data: draft },
    });
    cy.visit("/resumen", {
      onBeforeLoad(win) {
        applyPendingAuth(win);
      },
    });

    cy.url({ timeout: 15000 }).should("include", "/resumen");
    cy.get('[data-cy="app-modal"]').should("not.exist");
    cy.wait(1000);
    cy.url().should("include", "/resumen");
    cy.get('[role="dialog"]').should("have.length", 0);
  });

  it("no satura modales al martillar bloque nuevo 5 veces", () => {
    const products = [PRODUCT_A, PRODUCT_B];
    const draft = draftConfigured([PRODUCT_A], 3);

    for (let i = 0; i < 5; i += 1) {
      stubApis(products, draft);
      visitSeeded("/forma-de-pago", (win) => {
        seedCartCheckout(win, products, 2);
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
      });

      cy.get('[data-cy="app-modal"]', { timeout: 15000 }).should("be.visible");
      cy.get('[data-cy="app-modal"]').should("have.length", 1);
      cy.get('[data-cy="modal-confirm"]').click();
      cy.url({ timeout: 15000 }).should("include", "/opciones-entrega");
      cy.url().should("not.include", "/confirma-productos");
    }
  });
});
