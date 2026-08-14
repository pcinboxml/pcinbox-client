/**
 * @tags account
 * Perfil, configuración y cambio de contraseña.
 */
describe("Cuenta de usuario", () => {
  beforeEach(() => {
    const payload = Cypress.Buffer.from(
      JSON.stringify({
        idUser: "1",
        rol: "customer",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64");
    cy.setAuthSession({ token: `e30.${payload}.signature` });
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
    }).as("userPhone");
    cy.intercept("GET", "**/user/getPhotoUser*", {
      statusCode: 200,
      body: { data: { rutaImg: "" } },
    });
    cy.intercept("GET", "**/favorites/getTotalFavorites*", {
      statusCode: 200,
      body: { data: { totalFavorites: 0 } },
    });
  });

  describe("Perfil", () => {
    it("carga /perfil autenticado", () => {
      cy.intercept("GET", "**/address/hasAddressUser*", {
        statusCode: 200,
        body: { data: { data: [] } },
      }).as("addresses");

      cy.intercept("GET", "**/user/getPhotoUser*", {
        statusCode: 200,
        body: { data: null },
      }).as("photo");

      cy.visit("/perfil");
      cy.url().should("include", "/perfil");
    });

    it("actualiza el teléfono de users desde /perfil", () => {
      cy.intercept("POST", "**/user/updatePhone*", (request) => {
        expect(request.body).to.deep.equal({ phone: "+52 4777654321" });
        request.reply({
          statusCode: 200,
          body: {
            ok: true,
            data: {
              hasPhone: true,
              phoneMasked: "+52 ******4321",
            },
          },
        });
      }).as("updatePhone");

      cy.visit("/perfil");
      cy.contains("+52 ******4567").should("be.visible");
      cy.get('[data-cy="change-user-phone"]').click();
      cy.contains("Cambiar número de WhatsApp").should("be.visible");
      cy.contains("Sí, editar").click();
      cy.get('[data-cy="user-phone-input"]').should("have.value", "").type("4777654321");
      cy.get('[data-cy="save-user-phone"]').click();

      cy.wait("@updatePhone");
      cy.contains("Teléfono actualizado correctamente.").should("be.visible");
      cy.contains("+52 ******4321").should("be.visible");
    });

    it("solicita el teléfono a una cuenta Google y lo guarda desde el modal", () => {
      cy.intercept("GET", "**/user/getPhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: false,
            phoneMasked: null,
            isGoogleAccount: true,
            reminderDue: true,
            reminderAvailableAt: null,
          },
        },
      }).as("missingGooglePhone");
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
      }).as("saveGooglePhone");

      cy.visit("/principal");
      cy.contains("Agrega tu teléfono de WhatsApp").should("be.visible");
      cy.get('[data-cy="user-phone-input"]').type("4771234567");
      cy.get('[data-cy="save-user-phone"]').click();

      cy.wait("@saveGooglePhone");
      cy.contains("Agrega tu teléfono de WhatsApp").should("not.exist");
    });

    it("pospone durante 24 horas el modal descartado", () => {
      cy.intercept("GET", "**/user/getPhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: false,
            phoneMasked: null,
            isGoogleAccount: true,
            reminderDue: true,
            reminderAvailableAt: null,
          },
        },
      }).as("dueGooglePhone");
      cy.intercept("POST", "**/user/dismissPhonePrompt*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            reminderDue: false,
            reminderAvailableAt: new Date(
              Date.now() + 24 * 60 * 60 * 1000,
            ).toISOString(),
          },
        },
      }).as("dismissPhonePrompt");

      cy.visit("/principal");
      cy.contains("Agrega tu teléfono de WhatsApp").should("be.visible");
      cy.contains("Ahora no").click();
      cy.wait("@dismissPhonePrompt");

      cy.intercept("GET", "**/user/getPhone*", {
        statusCode: 200,
        body: {
          ok: true,
          data: {
            hasPhone: false,
            phoneMasked: null,
            isGoogleAccount: true,
            reminderDue: false,
            reminderAvailableAt: new Date(
              Date.now() + 24 * 60 * 60 * 1000,
            ).toISOString(),
          },
        },
      });

      cy.reload();
      cy.contains("Agrega tu teléfono de WhatsApp").should("not.exist");
    });

    it("no muestra el modal a una cuenta tradicional sin teléfono", () => {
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

      cy.visit("/principal");
      cy.contains("Agrega tu teléfono de WhatsApp").should("not.exist");
    });
  });

  describe("Cambiar contraseña", () => {
    it("muestra formulario de cambio de contraseña", () => {
      cy.visit("/cambiar-contrasena");
      cy.url().should("include", "/cambiar-contrasena");
      cy.get("body").should("be.visible");
    });
  });

  describe("Config usuario", () => {
    it("carga /configUser", () => {
      cy.visit("/configUser");
      cy.get("body").should("be.visible");
    });
  });

  describe("Menú cuenta navbar", () => {
    it("enlaces de cuenta visibles con sesión", () => {
      cy.visit("/principal");
      cy.contains("Mi cuenta").trigger("mouseover");
      cy.contains(/Mi perfil|perfil/i).should("exist");
      cy.contains(/Mis compras|historial/i).should("exist");
    });
  });
});
