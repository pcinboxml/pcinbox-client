# Plan: CP en modal domicilio — carga + error inline

## Hecho
- Al completar 5 dígitos: spinner + “Consultando colonias…”
- CP inválido/vacío/error API: leyenda roja bajo el campo (sin modal de error)
- `suppressErrorModal` en la consulta CP
- Guardar deshabilitado si hay error o lookup en curso
- En edición: conserva colonia si sigue en el listado

## Fuera de alcance
Formulario CP de perfil / facturación (fuera del modal RegisterDomicilio).
