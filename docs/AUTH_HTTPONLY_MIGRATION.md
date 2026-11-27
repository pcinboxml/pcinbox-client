# Auth: cookies httpOnly + BFF (sin JWT en JS)

## Modelo
El browser **nunca** guarda el JWT en memoria ni localStorage.

| Canal | Rol |
|-------|-----|
| Cookie `pcinbox_bff` (origen Next) | BFF local/Heroku/siempre; proxy `/api/bff/*` añade Bearer |
| Cookie `pcinbox_auth` (Domain `.pcinbox.com.mx`) | QA/PROD compartida entre APIs |
| Perfil en memoria | Solo `idUser`/nombre/email para UI |

## Flujos
1. Login email → respuesta con token (un instante) → `POST /api/auth/bff-session` → cookies; JS descarta token.
2. Google → `/api/auth/pcinbox-handoff` setea BFF + API cookies; sin token en JSON.
3. Axios/browser → `/api/bff/server|pagos|proveedores/...` (same-origin).

## Mitigaciones “PC / phishing” (parciales)
- Idle 30 min → logout (`SessionIdleGuard`).
- Redirect post-login solo paths relativos (`sanitizeAppRelativePath`).
- CSP + headers en `next.config`.
- **No cubre** malware del usuario ni sitios phishing externos.

## Servers
Pasarela/proveedores/server: Bearer **o** cookie `pcinbox_auth` + `X-PCINBOX-Client` en mutaciones cookie-only.
