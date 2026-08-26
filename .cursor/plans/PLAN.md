# Plan: contraseña cotización inline en confirma-productos

## Objetivo
Mostrar la contraseña especial de ensamble **al lado del badge Compra Segura** en `/confirma-productos`, sin modal.

## Archivos
- `useConfirmaProductos.tsx` — quitar modal ensamble; leer input inline al generar PDF
- `page.tsx` — campo junto a imagen compra segura
- `confirma-productos.module.css` — estilos del campo inline

## Pasos
1. Exportar componente inline + `showAssemblyPasswordField`
2. Tras modal de contacto, validar `#assembly-pwd-input` en página
3. Error inline si contraseña incorrecta (sin modal)

## Fuera de alcance
- Modal de contacto (nombre/teléfono) sigue igual
