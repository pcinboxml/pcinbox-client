const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl:  "http://localhost:3000",
    viewportWidth: 1280,
    viewportHeight: 800,
    defaultCommandTimeout: 12000,
    requestTimeout: 15000,
    responseTimeout: 15000,
    video: false,
    screenshotOnRunFailure: true,
    retries: {
      runMode: 1,
      openMode: 0,
    },
    env: {
      apiUrl: process.env.CYPRESS_API_URL || "http://localhost:8000/api/v1",
      apiProveedorUrl:
        process.env.CYPRESS_API_PROVEEDOR_URL || "http://localhost:8001/api/v1",
      apiPagosUrl:
        process.env.CYPRESS_API_PAGOS_URL || "http://localhost:8009/api/v1",
      testUserEmail: process.env.CYPRESS_TEST_EMAIL || "",
      testUserPassword: process.env.CYPRESS_TEST_PASSWORD || "",
    },
    setupNodeEvents(on, config) {
      return config;
    },
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: "cypress/support/e2e.js",
  },
});
