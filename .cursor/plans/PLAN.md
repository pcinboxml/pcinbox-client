# Plan: Un solo modal Sin cobertura

## Causa
Al marcar el radio se escribe `addressByStore` de inmediato → el effect de zona corre; Strict Mode / re-renders pueden lanzar 2 fetches y 2 `setDataModal`.

## Fix
1. En `SelectDomicilio`: solo aplicar domicilio al padre al pulsar **Aceptar** (selección local hasta entonces).
2. En el effect de zona: `requestId` + ref de dedupe para no abrir el mismo aviso dos veces.
