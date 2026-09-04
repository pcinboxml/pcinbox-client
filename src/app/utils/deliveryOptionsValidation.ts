import { AddressI } from "../interfaces/address/address.interface";
import { resolveGroupedProductKey } from "./checkoutValidation";

type DeliveryGroupForValidation = {
  groupKey?: string;
  storeId?: unknown;
  providerId?: string | number | null;
  products?: Array<{
    name?: string;
    providerId?: string | number | null;
    storeId?: unknown;
    licenseType?: string | null;
  }>;
};

type SetDataModal = (value: any) => void;

export type ValidateDeliveryOptionsParams = {
  groupedProducts: DeliveryGroupForValidation[];
  optionEnvio: Record<string, string>;
  seguroEnvio: Record<string, { required?: string; costo?: number }>;
  addressByStore: Record<string, number>;
  dataUserAddress: AddressI[] | null | undefined;
  setDataModal: SetDataModal;
};

/**
 * Misma validación que el botón Continuar en /opciones-entrega.
 * Abre el modal de error correspondiente y retorna false si algo falta.
 */
export function validateDeliveryOptionsBeforeProceed(
  params: ValidateDeliveryOptionsParams,
): boolean {
  const {
    groupedProducts,
    optionEnvio,
    seguroEnvio,
    addressByStore,
    dataUserAddress,
    setDataModal,
  } = params;

  const closeModal = () => {
    setDataModal((prev: any) => ({ ...prev, isOpen: false }));
  };

  const missingOptionsGroups: string[] = [];
  const allOptionsSelected = groupedProducts.every((group) => {
    const groupKey = resolveGroupedProductKey(group);
    const selectedOption = optionEnvio[groupKey];

    if (!selectedOption || selectedOption === "") {
      const productName = group.products?.[0]?.name || "Producto";
      missingOptionsGroups.push(productName);
      return false;
    }
    return true;
  });

  if (!allOptionsSelected) {
    setDataModal({
      isOpen: true,
      type: "error",
      message: `Falta seleccionar método de entrega para: ${missingOptionsGroups.join(", ")}`,
      title: "Métodos de entrega faltantes",
      onClose: closeModal,
      onConfirm: closeModal,
    });
    return false;
  }

  for (const group of groupedProducts) {
    const groupKey = resolveGroupedProductKey(group);
    const shippingMethod = optionEnvio[groupKey];

    if (
      shippingMethod === "paqueteexpress" ||
      shippingMethod === "estafeta"
    ) {
      const seguro = seguroEnvio[groupKey];

      if (!seguro || !seguro.required) {
        const productName = group.products?.[0]?.name || "Producto";
        setDataModal({
          isOpen: true,
          type: "error",
          message: `Seleccione si desea agregar seguro o no al envío por ${shippingMethod} de: ${productName}`,
          title: "Seguro de envío faltante",
          onClose: closeModal,
          onConfirm: closeModal,
        });
        return false;
      }
    }
  }

  for (const group of groupedProducts) {
    const groupKey = resolveGroupedProductKey(group);
    const shippingMethod = optionEnvio[groupKey];
    const addressId = addressByStore[groupKey];

    if (
      shippingMethod === "paqueteexpress" ||
      shippingMethod === "estafeta" ||
      shippingMethod === "envioLeon"
    ) {
      const isValidAddress =
        dataUserAddress &&
        dataUserAddress.some(
          (addr) => Number(addr.idAddress) === Number(addressId),
        );

      if (!addressId || addressId === 0 || !isValidAddress) {
        const productName = group.products?.[0]?.name || "Producto";
        setDataModal({
          isOpen: true,
          type: "error",
          message: `Debe tener un domicilio seleccionado para enviar: ${productName}`,
          title: "Domicilio faltante",
          onClose: closeModal,
          onConfirm: closeModal,
        });
        return false;
      }
    }
  }

  return true;
}

/** Para cotización: también exige costo de envío personalizado ya calculado. */
export function validateCustomShippingCostsForQuote(params: {
  groupedProducts: DeliveryGroupForValidation[];
  optionEnvio: Record<string, string>;
  costoEnvioProductByZone: Record<string, number>;
  setDataModal: SetDataModal;
}): boolean {
  const {
    groupedProducts,
    optionEnvio,
    costoEnvioProductByZone,
    setDataModal,
  } = params;

  const closeModal = () => {
    setDataModal((prev: any) => ({ ...prev, isOpen: false }));
  };

  for (const group of groupedProducts) {
    const groupKey = resolveGroupedProductKey(group);
    if (optionEnvio[groupKey] !== "envioLeon") continue;
    if (costoEnvioProductByZone[groupKey] !== undefined) continue;

    const productName = group.products?.[0]?.name || "Producto";
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Costo de envío pendiente",
      message: `Espera a que se calcule el costo del envío personalizado o verifica la cobertura del domicilio (${productName}).`,
      onClose: closeModal,
      onConfirm: closeModal,
    });
    return false;
  }

  return true;
}
