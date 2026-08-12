# Plan: parpadeo barra progreso checkout — DONE

## Causa
No era redirect. En cada re-render de la page, `StepIconComponent={(props) => ...}` era una función nueva → MUI remontaba el icono → `ImgWithFallback` reiniciaba loading (`opacity: 0` + spinner) → parpadeo.

## Fix
`TimelineComponent.tsx`:
- `StepIconComponent` estable (no inline)
- `connector` estable
- `img` nativo (sin spinner)
- `memo` del timeline

## Redirects
`useCheckoutGuard` solo navega si el step/ruta no coinciden o hay reconfig; no en cada click del contenido.
