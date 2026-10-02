# Match robusto de banners por categoría

## Objetivo
Que el badge (UI + OG) matchee en QA/PROD aunque el nombre en BD varíe (tildes, comas, espacios, mayúsculas).

## Cambio
- `normalizeCategoryName` más agresivo (solo letras/números)
- Aliases opcionales por banner
- Misma función para UI y link preview
