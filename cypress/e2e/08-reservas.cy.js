/**
 * @tags reservas
 * Reservas de mantenimiento e historial.
 */
describe("Reservas de mantenimiento", () => {
  beforeEach(() => {
    cy.setAuthSession();
  });

  describe("Agendar mantenimiento", () => {
    it("carga formulario de reserva", () => {
      cy.intercept("GET", "**/reservas/availability*", {
        statusCode: 200,
        body: { data: { slots: [] } },
      }).as("availability");

      cy.visit("/reservas/mantenimiento");
      cy.url().should("include", "/reservas/mantenimiento");
      cy.get("body").should("be.visible");
    });
  });

  describe("Historial de reservas", () => {
    it("lista reservas del usuario", () => {
      cy.intercept("GET", "**/reservas/getUserReservations*", {
        statusCode: 200,
        body: { data: [] },
      }).as("userReservations");

      cy.visit("/reservas/historial");
      cy.url().should("include", "/reservas/historial");
    });
  });

  describe("Detalle de reserva", () => {
    it("carga detalle por id", () => {
      cy.intercept("GET", "**/reservas/get/*", {
        statusCode: 200,
        body: {
          data: {
            id: 1,
            status: "confirmed",
            serviceType: "mantenimiento",
          },
        },
      }).as("reservationDetail");

      cy.visit("/reservas/mantenimiento/1");
      cy.get("body").should("be.visible");
    });
  });
});
