"use client";

import { useMediaQuery } from "@mui/material";
import { useTheContext } from "../services/globalContext";
import GridResumen from "./gridResumen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useService from "../services/useService";
import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";
import FormFactura from "../components/formFactura/FormFactura";
import useCheckoutDraft from "../hooks/useCheckoutDraft";
import useDeliveryReconfiguration from "../hooks/useDeliveryReconfiguration";
import useCheckoutSession from "../hooks/useCheckoutSession";
import useCartSync from "../hooks/useCartSync";
import useStorage from "../services/useStorage";
import { checkoutLineStockSignature } from "../utils/catalogLiveSync.utils";
import { blockCheckoutIfUnavailable } from "../utils/checkoutAvailability.utils";
import { markCheckoutOrderPendingCleanup } from "../utils/checkoutOrderCleanup";
import { bypassBeforeUnloadOnce } from "../hooks/useBeforeUnloadGuard";
import {
  checkoutLineUiKey,
  isBuyNowCheckoutLine,
  normalizeStoreId,
  productIdsMatch,
  resolveCheckoutMode,
} from "../utils/checkoutStorage";
import ProductI from "../interfaces/products/product.interface";
import { openActionErrorModal } from "../utils/actionErrorModal";

const useResumen = () => {
  const [loadingCreateOrder, setLoadingCreateOrder] = useState<boolean>(false);
  const creatingOrderRef = useRef(false);
  const { setDataModal, dataCart, buyNowProduct, hasToken, setDataCart } =
    useTheContext();
  const [selectedFactura, setSelectedFactura] = useState<boolean>(false);
  const [billingData, setBillingData] = useState(null);
  const [changingSucursal, setChangingSucursal] = useState(false);
  const changingSucursalRef = useRef(false);
  const [loadingRemoveProduct, setLoadingRemoveProduct] = useState(false);
  const [removingProductKey, setRemovingProductKey] = useState<string | null>(
    null,
  );
  const removingProductRef = useRef(false);

  const isSmallScreen = useMediaQuery("(max-width: 1250px)", {
    noSsr: true,
  });
  const isMobileCheckout = useMediaQuery("(max-width: 767px)", {
    noSsr: true,
  });

  const { requestGet, requestPost, totalPrice, productsToShow, onRouterLink } =
    useService();
  const { fetchSummary, summary, summaryError, buildPaymentPayload, loadingSummary } = useCheckoutDraft();
  const { requestPostPagos } = usePasarelaDePagos();
  const { checkoutMode, handleWriteStorageDataCart } = useStorage();
  const { updateBuyNowStore, abandonBuyNow } = useCheckoutSession();
  const { refreshCartFromServer } = useCartSync();
  const {
    refresh: refreshDeliveryState,
    goToDeliveryOptions,
    warningMessage,
    unconfiguredKeys,
    invalidShippingKeys,
  } = useDeliveryReconfiguration();

  const beginChangingSucursal = () => {
    if (changingSucursalRef.current) return false;
    changingSucursalRef.current = true;
    setChangingSucursal(true);
    return true;
  };

  const endChangingSucursal = () => {
    changingSucursalRef.current = false;
    setChangingSucursal(false);
  };

  const handleChangeSucursal = useCallback(
    async (row: any, newStoreId: number) => {
      if (Number(newStoreId) === Number(row.storeId)) return;
      if (creatingOrderRef.current || removingProductRef.current) return;
      if (!beginChangingSucursal()) return;

      try {
        const branches = Array.isArray(row.sucursal) ? row.sucursal : [];
        const newBranchInfo = branches.find(
          (branch: any) => Number(branch.branchId) === Number(newStoreId),
        );
        const newStockMax =
          newBranchInfo?.stock != null && !Number.isNaN(Number(newBranchInfo.stock))
            ? Number(newBranchInfo.stock)
            : 999;

        let finalQuantity = Number(row.quantity);
        let showQuantityAlert = false;
        if (finalQuantity > newStockMax) {
          finalQuantity = newStockMax;
          showQuantityAlert = true;
        }

        const idProduct = row.idProduct ?? row.id;
        const isBuyNowFlow =
          resolveCheckoutMode(checkoutMode, buyNowProduct, dataCart) ===
          "buy_now";

        let nextProducts: ProductI[] | undefined;

        if (isBuyNowFlow) {
          updateBuyNowStore(Number(newStoreId));
          nextProducts = (productsToShow ?? []).map((product) =>
            String(product.idProduct) === String(idProduct)
              ? {
                  ...product,
                  storeId: Number(newStoreId),
                  quantity: finalQuantity,
                }
              : product,
          );
        } else {
          const resp = await requestPost(
            { idProduct, storeId: newStoreId },
            "/cart/changeSucursal",
          );
          if (resp?.status !== 200) return;
          nextProducts = await refreshCartFromServer({ force: true });
        }

        await refreshDeliveryState();
        await fetchSummary(nextProducts);

        if (showQuantityAlert) {
          alert(
            `La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`,
          );
        }
      } catch (error) {
        console.error("Error al actualizar sucursal:", error);
        openActionErrorModal(setDataModal, {
          title: "No se cambió la sucursal",
          message:
            "Ocurrió un problema al cambiar de sucursal. Revisa tu conexión e intenta de nuevo.",
        });
      } finally {
        endChangingSucursal();
      }
    },
    [
      buyNowProduct,
      checkoutMode,
      dataCart,
      fetchSummary,
      productsToShow,
      refreshCartFromServer,
      refreshDeliveryState,
      requestPost,
      updateBuyNowStore,
    ],
  );

  const handleRemoveProduct = useCallback(
    async (idProduct: string | number, storeId?: number | null) => {
      if (
        removingProductRef.current ||
        loadingRemoveProduct ||
        changingSucursalRef.current ||
        creatingOrderRef.current
      ) {
        return;
      }

      removingProductRef.current = true;
      setRemovingProductKey(checkoutLineUiKey(idProduct, storeId));
      setLoadingRemoveProduct(true);

      const checkoutModeNow = resolveCheckoutMode(
        checkoutMode,
        buyNowProduct,
        dataCart,
      );
      const isBuyNowLine = isBuyNowCheckoutLine(
        idProduct,
        checkoutModeNow,
        buyNowProduct,
      );

      try {
        if (isBuyNowLine) {
          const { restoredCart } = abandonBuyNow();
          if (!restoredCart) {
            onRouterLink("/principal");
            return;
          }
          await refreshDeliveryState();
          await fetchSummary();
          return;
        }

        const cartLine = (dataCart ?? []).find(
          (item) =>
            productIdsMatch(item.idProduct, idProduct) &&
            (storeId == null ||
              normalizeStoreId(item.storeId) === normalizeStoreId(storeId)),
        );
        const resolvedStoreId = normalizeStoreId(storeId ?? cartLine?.storeId);

        const matchesLine = (item: ProductI) =>
          productIdsMatch(item.idProduct, idProduct) &&
          normalizeStoreId(item.storeId) === resolvedStoreId;

        if (!hasToken) {
          const remaining = (dataCart ?? []).filter((item) => !matchesLine(item));
          setDataCart(remaining);
          handleWriteStorageDataCart(remaining);
          if (remaining.length === 0) {
            onRouterLink("/principal");
            return;
          }
          await refreshDeliveryState();
          await fetchSummary(remaining);
          return;
        }

        const resp = await requestPost(
          { idProduct, storeId: resolvedStoreId },
          "/cart/removeProduct",
        );

        if (resp?.status !== 200) return;

        const remaining = await refreshCartFromServer({ force: true });
        if (remaining.length === 0) {
          onRouterLink("/principal");
          return;
        }

        await refreshDeliveryState();
        await fetchSummary(remaining);
      } catch {
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Error",
          message: "Error al eliminar el producto",
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      } finally {
        removingProductRef.current = false;
        setRemovingProductKey(null);
        setLoadingRemoveProduct(false);
      }
    },
    [
      abandonBuyNow,
      buyNowProduct,
      checkoutMode,
      dataCart,
      fetchSummary,
      handleWriteStorageDataCart,
      hasToken,
      loadingRemoveProduct,
      onRouterLink,
      refreshCartFromServer,
      refreshDeliveryState,
      requestPost,
      setDataCart,
      setDataModal,
    ],
  );

  const { columns, rows, totalPagar } = GridResumen({
    isSmallScreen,
    productSubtotal: Number(summary?.subtotal) || totalPrice,
    changingSucursal,
    loadingRemoveProduct,
    removingProductKey,
    onChangeSucursal: handleChangeSucursal,
    onRemoveProduct: handleRemoveProduct,
  });

  const productsKey = useMemo(
    () =>
      productsToShow
        ?.map((p) => checkoutLineStockSignature(p))
        .join("|") ?? "",
    [productsToShow],
  );

  useEffect(() => {
    if (!productsKey || !productsToShow?.length) return;
    void (async () => {
      try {
        await refreshDeliveryState();
        await fetchSummary(productsToShow);
      } catch {
        // fetchSummary ya traga errores de API; evitar unhandled rejection.
      }
    })();
    // Solo recargar cuando cambian los productos del checkout (productsKey).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productsKey, fetchSummary, refreshDeliveryState]);

  const costoTotalEnvio = Number(summary?.shippingTotal) || 0;

  const { costoEnvio, costoSeguro } = useMemo(() => {
    if (!summary?.dataPurchase) {
      return { costoEnvio: 0, costoSeguro: 0 };
    }

    return Object.values(summary.dataPurchase).reduce(
      (acc, item) => ({
        costoEnvio:
          acc.costoEnvio + Number(item?.costoEnvioProductByZone ?? 0),
        costoSeguro: acc.costoSeguro + Number(item?.costoSeguroEnvio ?? 0),
      }),
      { costoEnvio: 0, costoSeguro: 0 },
    );
  }, [summary?.dataPurchase]);

  const handleCreateOrder = async () => {
    if (
      creatingOrderRef.current ||
      loadingCreateOrder ||
      changingSucursalRef.current
    )
      return;

    if (blockCheckoutIfUnavailable(productsToShow, setDataModal)) {
      return;
    }

    creatingOrderRef.current = true;
    setLoadingCreateOrder(true);

    try {
      const deliveryState = await refreshDeliveryState();
      if (deliveryState.needsWarning) {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        const { openDeliveryReconfigModal } = await import(
          "../utils/deliveryReconfigModal"
        );
        openDeliveryReconfigModal({
          setDataModal,
          title: "Revisa la entrega",
          message:
            deliveryState.shippingWarningMessage ??
            warningMessage ??
            "Debes actualizar la opción de entrega antes de pagar.",
          pendingGroupKeys: [
            ...(deliveryState.unconfiguredKeys ?? unconfiguredKeys),
            ...(deliveryState.invalidShippingKeys ?? invalidShippingKeys),
          ],
          onGoToDeliveryOptions: goToDeliveryOptions,
        });
        return;
      }

      const payload = await buildPaymentPayload({
        requiredFactura: selectedFactura,
        products: productsToShow ?? undefined,
      });

      if (!payload) {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Error",
          message: "No se pudo validar el checkout. Revisa entrega y pago.",
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }

      const payName = payload.pay?.name;
      const cleanDataPurchase = Object.fromEntries(
        Object.entries(payload.dataPurchase || {}).map(([key, value]: [string, any]) => [
          key,
          {
            shipping_method: value.shipping_method,
            idAddress: value.idAddress,
            wantsInsurance: value.wantsInsurance,
            seguroEnvio: value.seguroEnvio,
          },
        ])
      );

      const cleanDataProduct = (payload.dataProduct || []).map((p: any) => ({
        idProduct: p.idProduct,
        idProductExt: p.idProductExt,
        quantity: p.quantity,
        storeId: p.storeId,
        providerId: p.providerId,
      }));

      const paymentBody = {
        userId: payload.userId,
        amount: payload.amount,
        dataPurchase: cleanDataPurchase,
        dataProduct: cleanDataProduct,
        requiredFactura: payload.requiredFactura,
      };

      if (payName === "mercadopago") {
        const resp = await requestPostPagos(
          paymentBody,
          "/mercadopago/preferencePago",
        );
        const initPoint =
          resp?.data?.data?.init_point ?? resp?.data?.init_point;

        if (resp?.status === 200 && initPoint) {
          bypassBeforeUnloadOnce();
          window.location.assign(initPoint);
          return;
        }
      } else if (payName === "openpay") {
        const resp = await requestPostPagos(
          paymentBody,
          "/openpay/generateLinkOpenPay",
        );
        const checkoutLink =
          resp?.data?.data?.data?.checkout_link ??
          resp?.data?.data?.checkout_link;
        const openPayOrderId =
          resp?.data?.data?.data?.idOrder ?? resp?.data?.data?.idOrder;

        if (resp?.status === 200 && checkoutLink) {
          if (openPayOrderId != null) {
            markCheckoutOrderPendingCleanup(openPayOrderId);
          }
          bypassBeforeUnloadOnce();
          window.location.assign(checkoutLink);
          return;
        }
      } else {
        creatingOrderRef.current = false;
        setLoadingCreateOrder(false);
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Método de pago no disponible",
          message:
            payName === "tarjeta_debito_credito" ||
            payName === "transferencia" ||
            payName === "efectivo_al_recoger" ||
            payName === "tarjeta_al_recoger" ||
            payName === "efectivo"
              ? "Este método de pago no está habilitado en línea. Selecciona Mercado Pago u OpenPay."
              : "Selecciona un método de pago válido antes de confirmar la compra.",
          showActions: true,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
        return;
      }

      creatingOrderRef.current = false;
      setLoadingCreateOrder(false);
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Error",
        message: "No se pudo iniciar el pago. Intenta de nuevo.",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } catch {
      creatingOrderRef.current = false;
      setLoadingCreateOrder(false);
      openActionErrorModal(setDataModal, {
        title: "No se pudo iniciar el pago",
        message:
          "Ocurrió un problema al confirmar tu compra. Revisa tu conexión e intenta de nuevo. Si el problema continúa, prueba otro método de pago.",
      });
    }
  };

  const handleSelectedFactura = async (
    event: React.SyntheticEvent,
    checked: boolean,
  ) => {
    if (
      creatingOrderRef.current ||
      loadingCreateOrder ||
      changingSucursalRef.current
    )
      return;

    setSelectedFactura(checked);

    if (billingData) {
      return;
    }

    if (checked == true) {
      try {
        const resp = await requestGet("/billing/getBillingByUser");
        if (resp.status == 200) {
          const data = resp.data;

          if (data.data.data == null) {
            setDataModal({
              isOpen: true,
              showActions: false,
              message: <FormFactura />,
              title: "Registro de facturación",
              type: "info",
              onClose: () => {
                setDataModal((prev) => ({ ...prev, isOpen: false }));
                setSelectedFactura(false);
              },
              onConfirm: () => {
                setDataModal((prev) => ({ ...prev, isOpen: false }));
              },
            });
          } else {
            setBillingData(data.data.data);
          }
        }
      } catch (error) {
        setSelectedFactura(false);
        openActionErrorModal(setDataModal, {
          title: "No se cargó la facturación",
          message:
            "No pudimos obtener tus datos de facturación. Intenta de nuevo.",
        });
      }
    }
  };

  return {
    loadingCreateOrder,
    changingSucursal,
    columns,
    rows,
    totalPrice,
    totalPagar,
    selectedFactura,
    summary,
    summaryError,
    fetchSummary,
    costoTotalEnvio,
    costoEnvio,
    costoSeguro,
    isMobileCheckout,
    handleCreateOrder,
    handleChangeSucursal,
    handleRemoveProduct,
    handleSelectedFactura,
    loadingSummary,
    loadingRemoveProduct,
    removingProductKey,
  };
};

export default useResumen;
