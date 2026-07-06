/**
 * @tags orders
 * Historial, mis compras, mis pedidos y detalle.
 */
describe("Pedidos e historial", () => {
  beforeEach(() => {
    cy.setAuthSession();
  });

  describe("Historial de compras", () => {
    beforeEach(() => {
      cy.intercept("POST", "**/sales/filterSales*", {
        statusCode: 200,
        body: {
          data: {
            sales: [
              {
                idOrder: 100,
                total: 1500,
                status: "paid",
                createdAt: new Date().toISOString(),
                products: [{ name: "Gabinete Test", quantity: 1 }],
              },
            ],
            totalPages: 1,
          },
        },
      }).as("filterSales");
    });

    it("carga historial con filtros", () => {
      cy.visit("/historial-de-compras");
      cy.url().should("include", "/historial-de-compras");
      cy.wait("@filterSales");
      cy.get("body").should("be.visible");
    });
  });

  describe("Mis compras", () => {
    it("carga timeline de compras", () => {
      cy.intercept("GET", "**/sales/historySalesByUser*", {
        statusCode: 200,
        body: { data: [] },
      }).as("historySales");

      cy.visit("/mis-compras");
      cy.url().should("include", "/mis-compras");
    });
  });

  describe("Mis pedidos", () => {
    it("carga tabla de pedidos", () => {
      cy.intercept("GET", "**/sales/getPedidosByUser*", {
        statusCode: 200,
        body: { data: [] },
      }).as("pedidos");

      cy.visit("/mis-pedidos");
      cy.url().should("include", "/mis-pedidos");
    });
  });

  describe("Detalle de pedido", () => {
    it("carga detalle por id", () => {
      cy.intercept("POST", "**/sales/getSalesByUser*", {
        statusCode: 200,
        body: {
          data: {
            idOrder: 100,
            total: 1500,
            products: [],
            shipments: [],
          },
        },
      }).as("orderDetail");

      cy.visit("/detalles-pedido/100");
      cy.get("body").should("be.visible");
    });
  });
});
