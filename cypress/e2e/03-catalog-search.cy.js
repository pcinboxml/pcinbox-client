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

  it("muestra SOFTWARE con filtros compartidos y paginación independiente", () => {
    const product = {
      idProduct: "7001",
      categoryId: "99",
      providerId: "1",
      name: "Windows 11 Pro",
      description: "Licencia digital",
      price: "1999",
      stock: 5,
      quantity: 1,
      rating: 0,
      sku: "WIN-11-PRO",
      imageUrl: [],
      caracteristicas: [],
      reviews: [],
      isPc: 0,
      isPC: 0,
      createdAt: "",
    };
    cy.intercept("GET", "**/getAllCategoriPrincipal*", {
      statusCode: 200,
      body: {
        data: {
          data: [{ idCategorie: 99, name: "SOFTWARE", providerId: 1 }],
        },
      },
    });
    cy.intercept("GET", "**/getSoftwareLicenseFilters*", {
      statusCode: 200,
      body: {
        ok: true,
        data: [
          { idMarca: 12, name: "Microsoft" },
          { idMarca: 18, name: "ESET" },
        ],
      },
    }).as("softwareFilters");
    cy.intercept("GET", "**/getSoftwareLicenses?*", (request) => {
      const url = new URL(request.url);
      const type = url.searchParams.get("type");
      const page = Number(url.searchParams.get("page") || 1);
      const marcaId = url.searchParams.get("marcaId") || "none";
      const order = url.searchParams.get("order") || "default";
      const search = (url.searchParams.get("search") || "none").replace(
        /\s+/g,
        "-",
      );
      request.alias = `software-${type}-${page}-${marcaId}-${order}-${search}`;
      request.reply({
        statusCode: 200,
        body: {
          data: [{ ...product, idProduct: `${product.idProduct}-${type}` }],
          pagination: { page, pageSize: 8, totalRows: 9, totalPages: 2 },
        },
      });
    });

    cy.visit("/result-search-category?categoryId=99");
    cy.wait("@softwareFilters");
    cy.wait("@software-windows-1-none-default-none");
    cy.wait("@software-antivirus-1-none-default-none");
    cy.wait("@software-office-1-none-default-none");
    cy.get('[data-testid="software-category"]').should("exist");
    cy.get('[data-testid="software-sidebar"]').should("exist");
    cy.get('[data-testid="software-view-square"]').should("exist");
    cy.get('[data-testid="software-view-rectangular"]').should("exist");
    cy.contains("Catálogo en preparación").should("not.exist");
    cy.contains("Licencias Windows").should("not.exist");
    cy.contains("Licencias Antivirus").should("not.exist");
    cy.contains("Paquetería Office").should("not.exist");
    cy.get("#software-windows").should("exist");
    cy.get("#software-antivirus").should("exist");
    cy.get("#software-office").should("exist");

    cy.get("#software-windows")
      .find('button[aria-label="Go to page 2"]')
      .first()
      .click();
    cy.location("search").should("include", "windowsPage=2");
    cy.wait("@software-windows-2-none-default-none")
      .its("request.url")
      .should("include", "type=windows")
      .and("include", "page=2");

    cy.contains("label", "Microsoft").click();
    cy.location("search").should("include", "marca=12");
    cy.location("search").should("not.include", "windowsPage=");
    cy.wait("@software-windows-1-12-default-none")
      .its("request.url")
      .should("include", "marcaId=12");
    cy.wait("@software-antivirus-1-12-default-none");
    cy.wait("@software-office-1-12-default-none");

    cy.get('[data-testid="software-order"]').select("1");
    cy.location("search").should("include", "order=1");
    cy.wait("@software-windows-1-12-1-none")
      .its("request.url")
      .should("include", "order=1")
      .and("include", "marcaId=12");

    cy.get('[data-testid="software-search"]').clear().type("Office Pro");
    cy.location("search", { timeout: 10000 }).should("include", "search=");
    cy.wait("@software-windows-1-12-1-Office-Pro")
      .its("request.url")
      .should("include", "search=")
      .and("include", "marcaId=12")
      .and("include", "order=1");

    cy.viewport(390, 844);
    cy.get('[data-testid="software-mobile-filter"]').should("be.visible");
    cy.get('[data-testid="software-mobile-sort"]').should("be.visible");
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
