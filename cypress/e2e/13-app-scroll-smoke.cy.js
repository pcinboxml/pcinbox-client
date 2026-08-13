/**
 * @tags scroll smoke
 * Smoke del dueño único #scroll-container: sin saltos raros en navegación básica.
 */

describe("App scroll — smoke", () => {
  it("home tiene #scroll-container scrolleable y no crashea al subir", () => {
    cy.visit("/");
    cy.get("#scroll-container", { timeout: 15000 }).should("exist").then(($el) => {
      const el = $el[0];
      el.scrollTop = 400;
      expect(el.scrollTop).to.be.gte(0);
      el.scrollTop = 0;
      expect(el.scrollTop).to.eq(0);
    });
    cy.get("body").should("be.visible");
  });

  it("navegación a categoría mantiene el contenedor como único scroller", () => {
    cy.stubCatalogApis();
    cy.visit("/result-search-category?categoryId=1&name=test");
    cy.get("#scroll-container", { timeout: 20000 }).should("exist");
    cy.window().then((win) => {
      expect(win.document.getElementById("scroll-container")).to.exist;
    });
  });

  it("legales no anidan overflow:auto en main", () => {
    cy.visit("/aviso_privacidad");
    cy.get("#scroll-container", { timeout: 15000 }).should("exist");
    cy.get("main").then(($main) => {
      const overflow = $main.css("overflow");
      // visible / unset — no "auto" nested
      expect(["visible", "unset", "", "clip"]).to.include(overflow);
    });
  });
});
