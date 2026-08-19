# Plan: Modernizar alertas de contenido vacío

## Objetivo
Reemplazar `<Alert severity="info">Sin contenido disponible</Alert>` y empty states simples por componente `EmptyState` moderno en pcinbox-client y pcinbox_admin.

## Hecho
- Componente `EmptyState` en ambos repos (icono, título, descripción, acción opcional, variante compact).
- Reemplazos en checkout, catálogo, favoritos, historial, admin (dashboard, clientes, proveedores, etc.).

## Fuera de alcance
Alerts informativos de flujo (instrucciones checkout, TechSmart), loading states, errores de validación.
