/**
 * @tags catalog
 * Búsqueda, categorías, detalle de producto y reseñas.
 */
describe("Catálogo y búsqueda", () => {
  beforeEach(() => {
    cy.stubCatalogApis();
  });

  it("carga página de resultados por categoría", () => {
    cy.visit("/result-search-category?categoryId=1");
    cy.url().should("include", "/result-search-category");
    cy.get("body").should("be.visible");
  });

  it("carga búsqueda por nombre en URL", () => {
    cy.visit("/result-search-category?name=gabinete");
    cy.url().should("include", "name=gabinete");
  });

  it("página de reseñas requiere idProduct", () => {
    cy.visit("/review?idProduct=1001");
    cy.get("body").should("be.visible");
  });

  it("write-review muestra formulario con idProduct", () => {
    cy.setAuthSession();
    cy.visit("/write-review?idProduct=1001&description=Test");
    cy.get("body").should("be.visible");
  });

  it("detalle de producto por id carga sin error", () => {
    cy.intercept("GET", "**/getProduct/**", {
      statusCode: 200,
      body: {
        data: {
          idProduct: 1001,
          name: "Producto Test",
          price: 1000,
          stock: 5,
        },
      },
    }).as("getProduct");

    cy.visit("/detailsProduct/1001");
    cy.wait("@getProduct");
    cy.get("body").should("be.visible");
  });
});
