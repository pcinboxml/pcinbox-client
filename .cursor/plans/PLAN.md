# Fix preview WhatsApp (imagen nítida)

## Hecho
- `public/og-home.jpg` 1200×630 desde banner real “TU MEJOR JUGADA” (ImageKit prod)
- Metadata home/principal con width/height + jpg
- Categorías: ImageKit `tr=w-1200,h-630,cm-pad_resize` (banner completo nítido)
- Fallback categoría → `og-home.jpg`

## Post-deploy
Redeploy QA/prod + refresh caché WhatsApp (Facebook Sharing Debugger).
