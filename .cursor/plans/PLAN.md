# Plan: Modal bloqueado durante petición

## Objetivo
Con petición en curso: no cerrar modal (X / fuera / Cancelar) y alerta nativa si el usuario refresca o sale.

## Hecho
- `ModalComponent`: `isBusy` = preventClose | confirmLoading | confirming → oculta X, ignora backdrop, deshabilita acciones + `beforeunload`
- Register/Eliminar domicilio: `preventClose` + botones disabled
- `PhoneNumberForm`: `preventClose` mientras guarda en modal

## Fuera de alcance
Cambiar copy del diálogo nativo del navegador (no es personalizable).
