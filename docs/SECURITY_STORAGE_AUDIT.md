# Auditoría storage / secretos — pcinbox-client + pcinbox_admin

Principio: el navegador no es de confianza. Storage = UX. Authz = JWT/cookie + DB.

## pcinbox-client

| Canal | Estado |
|-------|--------|
| Cookie `pcinbox_auth` | httpOnly |
| JWT memoria | Solo tab; F5 vía `/user/accessToken` |
| `useSession` | Sin API JWT |
| LS identidad (`token`, `idUser`, `email`, …) | No; scrub al boot |
| `NEXT_PUBLIC_KEY_JWT` | **Eliminado del uso** |
| `GOOGLE_CLIENT_SECRET` | Solo server env |

## pcinbox_admin

| Canal | Estado |
|-------|--------|
| JWT | `authMemory` |
| `adminRole` | Memoria (scrub LS legado) |
| Mutaciones | Rol desde DB en server |

## CSRF

Mutaciones con auth solo-cookie → header `X-PCINBOX-Client: 1` obligatorio (`MiddleAuthRoute`).

## Checklist

1. LS limpio de auth tras login
2. Bundle sin secretos de firma/OAuth
3. Tamper role UI → 403 en API
4. CSRF sin header → 403 en POST cookie-only
