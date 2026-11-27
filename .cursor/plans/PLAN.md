# Plan: BFF + idle + anti open-redirect

## Hecho
- `/api/bff/{server,pagos,proveedores}` + cookie `pcinbox_bff`
- Browser sin JWT en memoria (también local)
- Handoff Google setea BFF cookie sin bootstrapToken
- Idle 30 min + sanitize redirect post-login

## Residual humano
- Phishing externo / malware: solo se mitiga, no se elimina
