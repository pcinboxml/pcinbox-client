const AUTH_KEYS = ["token", "idUser", "email", "name", "lastname", "authGoogle"];

const sel = {
  login: {
    form: '[data-cy="login-form"]',
    email: '[data-cy="login-email"]',
    password: '[data-cy="login-password"]',
    submit: '[data-cy="login-submit"]',
    register: '[data-cy="login-register"]',
    accountToggle: '[data-cy="nav-account-toggle"]',
  },
  checkout: {
    nextStep: '[data-cy="checkout-next-step"]',
    emptyCart: '[data-cy="checkout-empty-cart"]',
    confirmPurchase: '[data-cy="checkout-confirm-purchase"]',
    deliveryContinue: '[data-cy="checkout-delivery-continue"]',
    paymentContinue: '[data-cy="checkout-payment-continue"]',
    paymentMethod: (method) => `[data-cy="payment-method-${method}"]`,
  },
  cart: {
    checkout: '[data-cy="cart-checkout"]',
  },
};

/** JWT no firmado con exp futuro (la UI solo valida payload/exp). */
const buildMockJwt = ({ email, idUser }) => {
  const toBase64Url = (value) =>
    btoa(unescape(encodeURIComponent(JSON.stringify(value))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");

  const header = toBase64Url({ alg: "none", typ: "JWT" });
  const payload = toBase64Url({
    email,
    idUser: String(idUser),
    rol: "user",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60,
  });
  return `${header}.${payload}.cypress`;
};

const buildAuthSession = (session = {}) => {
  const {
    idUser = "1",
    email = "e2e@test.pcinbox.com",
    name = "E2E",
    lastname = "Tester",
    authGoogle = false,
  } = session;
  return {
    token: session.token || buildMockJwt({ email, idUser }),
    idUser: String(idUser),
    email,
    name,
    lastname,
    authGoogle: authGoogle ? "true" : "false",
  };
};

const applyAuthSession = (win, data) => {
  win.localStorage.setItem("token", data.token);
  win.localStorage.setItem("idUser", data.idUser);
  win.localStorage.setItem("email", data.email);
  win.localStorage.setItem("name", data.name);
  win.localStorage.setItem("lastname", data.lastname);
  win.localStorage.setItem("authGoogle", data.authGoogle);
};

/**
 * Inyecta sesión JWT. Si aún no hay página del app, queda pendiente
 * para el próximo cy.visit (onBeforeLoad).
 */
Cypress.Commands.add("setAuthSession", (session = {}) => {
  const data = buildAuthSession(session);
  Cypress.env("pendingAuthSession", data);

  cy.url({ log: false }).then((url) => {
    if (url && url.startsWith("http")) {
      cy.window({ log: false }).then((win) => applyAuthSession(win, data));
    }
  });
});

Cypress.Commands.add("clearAuthSession", () => {
  cy.window().then((win) => {
    AUTH_KEYS.forEach((key) => win.localStorage.removeItem(key));
  });
});

Cypress.Commands.add("openLoginDropdown", () => {
  cy.get(sel.login.accountToggle).first().trigger("mouseover");
  cy.get(sel.login.form).should("be.visible");
});

Cypress.Commands.add("loginViaUI", (email, password) => {
  cy.openLoginDropdown();
  cy.get(sel.login.email).clear().type(email);
  cy.get(sel.login.password).clear().type(password);
  cy.get(sel.login.submit).click();
});

/**
 * Login real contra API + sesión en localStorage.
 * Requiere CYPRESS_TEST_EMAIL y CYPRESS_TEST_PASSWORD.
 */
Cypress.Commands.add("loginViaApi", () => {
  const email = Cypress.env("testUserEmail");
  const password = Cypress.env("testUserPassword");

  if (!email || !password) {
    throw new Error(
      "Configura CYPRESS_TEST_EMAIL y CYPRESS_TEST_PASSWORD para loginViaApi",
    );
  }

  cy.request({
    method: "POST",
    url: `${Cypress.env("apiUrl")}/user/login`,
    body: { email, password },
    failOnStatusCode: true,
  }).then((resp) => {
    const data = resp.body?.data ?? resp.body;
    cy.setAuthSession({
      token: data.token,
      idUser: data.idUser,
      email,
      name: data.name,
      lastname: data.lastname,
      authGoogle: false,
    });
  });
});

Cypress.Commands.add("visitAuthenticated", (path, session = {}) => {
  const data = buildAuthSession(session);
  Cypress.env("pendingAuthSession", data);
  cy.visit(path, {
    onBeforeLoad(win) {
      applyAuthSession(win, data);
    },
  });
});

Cypress.Commands.add("stubCatalogApis", () => {
  cy.fixture("catalog").then((catalog) => {
    cy.intercept("GET", "**/getAllCategoriPrincipal*", {
      statusCode: 200,
      body: catalog.categories,
    }).as("getCategories");

    cy.intercept("GET", "**/getAllProduct*", {
      statusCode: 200,
      body: catalog.products,
    }).as("getProducts");

    cy.intercept("GET", "**/searchProductInput*", {
      statusCode: 200,
      body: catalog.searchSuggestions,
    }).as("searchProducts");
  });
});

Cypress.Commands.add("stubCartApis", () => {
  cy.fixture("cart").then((cart) => {
    cy.intercept("GET", "**/cart/getCart*", {
      statusCode: 200,
      body: { data: cart.items },
    }).as("getCart");

    cy.intercept("POST", "**/cart/addProduct*", {
      statusCode: 200,
      body: { data: { ok: true } },
    }).as("addProduct");

    cy.intercept("POST", "**/cart/removeProduct*", {
      statusCode: 200,
      body: { data: { ok: true } },
    }).as("removeProduct");

    cy.intercept("POST", "**/cart/removeAllCart*", {
      statusCode: 200,
      body: { data: { ok: true } },
    }).as("clearCart");
  });
});

Cypress.Commands.add("stubCheckoutDraftApis", () => {
  cy.fixture("checkout").then((checkout) => {
    cy.intercept("POST", "**/checkout/saveDraft*", {
      statusCode: 200,
      body: { data: checkout.draft },
    }).as("saveDraft");

    cy.intercept("GET", "**/checkout/getDraft*", {
      statusCode: 200,
      body: { data: checkout.draft },
    }).as("getDraft");

    cy.intercept("POST", "**/checkout/summary*", {
      statusCode: 200,
      body: { data: checkout.summary },
    }).as("checkoutSummary");

    cy.intercept("POST", "**/checkout/buildPayment*", {
      statusCode: 200,
      body: { data: checkout.paymentPayload },
    }).as("buildPayment");

    cy.intercept("GET", "**/address/hasAddressUser*", {
      statusCode: 200,
      body: { data: { data: checkout.addresses } },
    }).as("getAddresses");
  });
});

Cypress.Commands.add("closeMuiModalIfOpen", () => {
  cy.get("body").then(($body) => {
    if ($body.find('[role="dialog"]').length) {
      cy.get('[role="dialog"] button').contains(/cerrar|aceptar|ok|confirmar/i).click({ force: true });
    }
  });
});
