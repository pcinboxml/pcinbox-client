# Plan: Layout estable en todos los modales

## Objetivo
Que ningún modal recorte footer ni tenga overlay scrolleable: caben en viewport; scrollea el cuerpo; acciones fijas abajo.

## Archivos a tocar
- `src/app/components/modal/ModalComponent.tsx` (shell para message y children)
- Formularios/listas anidados: `FormFactura`, `PhoneNumberForm`, `BranchSelector`, `RemoveAccountComponent`, ubicación sucursal
- Wrappers extra (`border`, `branchSelectorWrapper`) que rompen el flex
- Cropper de perfil (overlay propio)

## Pasos
1. Shell: cuerpo anidado si hay JSX y `showActions: false`; si hay acciones del modal, el cuerpo scrollea y el footer no se recorta
2. Cada cuerpo con botones propios: flex + overflow interno + footer `shrink-0`
3. Quitar wrappers que impiden que el contenido tome altura

## Fuera de alcance
Cambiar copy o lógica de negocio.
