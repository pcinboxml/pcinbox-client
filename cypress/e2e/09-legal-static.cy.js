/**
 * @tags legal, static
 * Páginas legales y estáticas sin navbar completo.
 */
describe("Páginas legales", () => {
  it("carga términos y condiciones", () => {
    cy.visit("/terminos_y_condiciones");
    cy.url().should("include", "/terminos_y_condiciones");
    cy.get("body").should("be.visible");
  });

  it("carga aviso de privacidad", () => {
    cy.visit("/aviso_privacidad");
    cy.url().should("include", "/aviso_privacidad");
    cy.get("body").should("be.visible");
  });
});
