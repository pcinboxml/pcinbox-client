# Plan: Ola 10 — Reintentar Dicotech + smoke filtro

## Estado: COMPLETADA

### Pasarela
- `POST /orders/admin/retryDicotechPostPayment` (MiddleAdminRoute)
- Service `retryDicotechPostPayment`: reusa `processDicotechOrderAfterPayment`
- Rate limit path añadido en security middleware

### Admin
- Botón **Reintentar Dicotech** en modal de productos (orden pagada + Dicotech)
- Limpia `hasDicotechPendingProducts` si responde OK
- Filtro `data-testid="ventas-provider-pending-filter"`

### Smoke
- `pcinbox_admin/cypress/e2e/ventas-dicotech-pending.cy.ts`

## Cómo verificar
1. Admin → Ventas → Pendientes proveedor = Dicotech sin purchaseId → chip visible
2. Abrir productos de orden pagada Dicotech → Reintentar Dicotech
3. `cd pcinbox_admin && npx cypress run --spec cypress/e2e/ventas-dicotech-pending.cy.ts`
