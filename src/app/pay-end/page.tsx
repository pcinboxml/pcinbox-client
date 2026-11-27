"use client";

import EmptyState from "../components/emptyState/EmptyState";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import Barcode from "react-barcode";
import usePayEnd from "./usePayEnd";
import { MdAutorenew, MdCopyAll, MdSchedule } from "react-icons/md";
import useService from "../services/useService";
import useStorage from "../services/useStorage";
import useCheckoutSession from "../hooks/useCheckoutSession";
import { peekRemotePickupNoticePending } from "../utils/checkoutSessionStorage";
import styles from "./pay-end.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";

function DetailRow({
  label,
  value,
  mono = false,
  bold = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-zinc-700 last:border-0">
      <span className="text-sm text-gray-600 dark:text-zinc-300">{label}</span>
      <span
        className={`text-sm text-gray-900 dark:text-zinc-50 ${mono ? "font-mono" : ""} ${bold ? "font-bold text-base" : "font-semibold"
          }`}
      >
        {value}
      </span>
    </div>
  );
}

const PayEnd = () => {
  const [idOrder, setIdOrder] = useState("");
  const [methodPay, setMethodPay] = useState("");
  const [expired, setExpired] = useState("");
  const [paramsChecked, setParamsChecked] = useState(false);
  const [showRemotePickupNotice, setShowRemotePickupNotice] = useState(false);

  const {
    dataOrderCash,
    loadingOrderCash,
    orderCashError,
    loadingDownloadBar,
    actionFeedback,
    handleGetOrderCash,
    formatDate,
    handleDownloadBar,
    handleCopy,
  } = usePayEnd();

  const { formatCurrency } = useService();
  const { progressPay } = useStorage();
  const { clearCartAfterOrderPlaced } = useCheckoutSession();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);

    const idParam = urlParams.get("id");
    const idOrderParam = urlParams.get("idOrder");
    const methodPayParam = urlParams.get("method_pay");
    const expiredParam = urlParams.get("expired");

    // Leer antes de limpiar checkout: el flag vive en sessionStorage.
    setShowRemotePickupNotice(peekRemotePickupNoticePending());

    if (idOrderParam) {
      setIdOrder(idOrderParam);
      void clearCartAfterOrderPlaced(idOrderParam);
    }

    if (methodPayParam) {
      void handleGetOrderCash(idParam, idOrderParam);
      setMethodPay(methodPayParam);
    }

    if (expiredParam) {
      setExpired(expiredParam);
    }

    setParamsChecked(true);
  }, []);

  return (
    <section className={styles.section}>
      {!paramsChecked || loadingOrderCash ? (
        <div
          className={`${styles.loadingRow} text-[#808080] dark:text-zinc-400`}
          aria-busy="true"
          aria-live="polite"
        >
          <span className={styles.loadingSpinnerSlot} aria-hidden>
            <MdAutorenew size={22} className="the-spinner" />
          </span>
          <span>Cargando comprobante...</span>
        </div>
      ) : orderCashError ? (
        <EmptyState
          title="No se pudo cargar el pago"
          description={orderCashError}
          icon="default"
        />
      ) : idOrder == "" || dataOrderCash == null ? (
        <EmptyState
          title="Contenido no disponible"
          description="No encontramos la información de este pago."
          icon="default"
        />
      ) : (
        <div className="w-full">
          {actionFeedback ? (
            <p className="text-center text-sm text-[#606060] dark:text-zinc-400 mb-2">
              {actionFeedback}
            </p>
          ) : null}
          <span
            className={`text-[#808080] font-bold block text-center text-[18px] ${styles.readyTitle}`}
            style={{ fontStyle: "italic" }}
          >
            ¡Todo Listo!
          </span>

          {showRemotePickupNotice ? (
            <aside
              className={styles.remotePickupNotice}
              role="status"
              aria-live="polite"
              aria-label="Tiempo de llegada a sucursal"
              data-cy="remote-pickup-lead-time-notice"
            >
              <span className={styles.remotePickupNoticeIcon} aria-hidden>
                <MdSchedule size={22} />
              </span>
              <p className={styles.remotePickupNoticeText}>
                Elegiste <strong>Recoger en sucursal</strong> con productos de
                bodegas foráneas (
                <strong>PCinBOX-SFD</strong>, <strong>PCinBOX-GDL</strong>{" "}
                y/o <strong>PCinBOX-CDMX</strong>). Tardarán{" "}
                <strong>2 a 3 días hábiles</strong> en llegar a la sucursal
                PCinBOX para su recolección.
              </p>
            </aside>
          ) : (
            <aside
              className={styles.deliveryLegend}
              aria-label="Tiempos de entrega"
            >
              <span className={styles.deliveryLegendIcon} aria-hidden>
                <MdSchedule size={22} />
              </span>
              <p className={styles.deliveryLegendText}>
                En bodegas de{" "}
                <strong>PCinBOX-SFD</strong>, <strong>PCinBOX-GDL</strong> y{" "}
                <strong>PCinBOX-CDMX</strong> el tiempo de entrega es de{" "}
                <strong>2 a 3 días hábiles</strong> a partir de que se ha
                confirmado la compra.
              </p>
            </aside>
          )}

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <ImgWithFallback
                src="/logo_blanco_pcinbox.png"
                width={70}
                height={70}
                style={{ objectFit: "contain" }}
                loading="lazy"
              />
              <span className="font-bold text-white">|</span>
              <span className={styles.panelHeaderTitle}>
                PEDIDO REALIZADO CORRECTAMENTE
              </span>
            </div>

            <div className={styles.panelBody}>
              {methodPay == "oxxo" ? (
                <div className="w-full">
                  <div className="mb-4 rounded-lg border border-dashed border-gray-300 dark:border-zinc-600 bg-gray-50 dark:bg-zinc-900/60 p-4">
                    <h3 className="font-bold text-gray-800 dark:text-zinc-100 mb-3 text-center">
                      Código de Barras
                    </h3>

                    {dataOrderCash?.amount ? (
                      <span className="mb-3 text-[#606060] dark:text-zinc-300 text-[20px] block font-bold">
                        Total a pagar:{" "}
                        <span className="text-black dark:text-zinc-50 font-bold">
                          {formatCurrency(
                            Number(dataOrderCash.amount.toFixed(2)),
                          )}{" "}
                          pesos
                        </span>
                      </span>
                    ) : null}

                    <div className={styles.barcodeWrapper}>
                      <Barcode
                        value={dataOrderCash?.payment_method.reference}
                      />
                    </div>

                    <div className="text-center">
                      <button
                        disabled={loadingDownloadBar}
                        onClick={() =>
                          handleDownloadBar(
                            dataOrderCash?.payment_method.reference,
                          )
                        }
                        className="flex items-center justify-center mx-auto my-2 px-3 py-1 bg-[#606060] text-white text-xs rounded"
                      >
                        {loadingDownloadBar ? (
                          <MdAutorenew
                            size={20}
                            className="m-auto the-spinner"
                          />
                        ) : (
                          <>
                            <Download className="w-3 h-3 mr-1 mx-1" />
                            Descargar código
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className={styles.orderTitle}>
                    Guarda el siguiente número de pedido de la sucursal PCINBOX
                    Léon y sigue los pasos que se describen debajo:
                  </p>

                  <span className="block mt-2 font-bold text-center text-[var(--app-brand)] text-[25px]">
                    # {dataOrderCash?.order_id}
                  </span>
                </div>
              ) : (
                <div className="w-full">
                  <p className={styles.orderTitle}>
                    Guarda el siguiente número de pedido de la sucursal{" "}
                    <b className={styles.brandInline}>PCINBOX </b>
                    León y sigue los pasos que se describen debajo:
                  </p>
                  <div className="w-full flex justify-center items-center gap-2 mt-3">
                    <span className="text-[var(--app-brand)] font-bold text-[25px] block text-center">
                      {idOrder}
                    </span>
                    <MdCopyAll
                      size={40}
                      color="var(--app-brand)"
                      title="Copiar Orden"
                      className="cursor-pointer"
                      onClick={() => handleCopy(idOrder)}
                    />
                  </div>

                  <div className={styles.barcodeWrapper}>
                    <Barcode value={idOrder} />
                  </div>

                  {dataOrderCash?.payment_method?.type == "bank_transfer" ||
                  dataOrderCash?.payment_method.type === "bank_account" ? (
                    <div className="space-y-3 mt-3">
                      <span className="text-[20px] text-black dark:text-zinc-50 font-bold">
                        Datos Bancarios para hacer la transferencia
                      </span>
                      <DetailRow
                        label="Banco"
                        value={dataOrderCash?.payment_method.bank!}
                      />
                      {dataOrderCash?.payment_method?.clabe && (
                        <DetailRow
                          label="CLABE"
                          value={dataOrderCash?.payment_method?.clabe}
                          mono
                        />
                      )}
                      <DetailRow
                        label="Referencia"
                        value={dataOrderCash?.payment_method?.name!}
                        mono
                      />
                      <DetailRow
                        label="Beneficiario"
                        value={"LIZBETH ORDAZ CAMACHO"}
                        mono
                      />
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          <span className={styles.introNote}>
            Por favor lee atentamente y sigue los pasos que correspondan con
            las características de tu pedido.
          </span>

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderTitle}>
                PEDIDOS CON FORMA DE ENTREGA &quot;PASO A RECOGER&quot; SIN PAGO
                EN LÍNEA
              </span>
            </div>
            <div className={styles.panelBody}>
              <p className={styles.panelStep}>
                1. Anota el número de pedido o imprime ésta pantalla
              </p>
              <p className={styles.panelStep}>
                2. Acude al mostrador de la sucursal correspondiente al pedido y
                proporciona el número de pedido al vendedor.
              </p>
              <p className={styles.panelStep}>
                3. Se pedirá una identificación, tu nombre debe coincidir con el
                de la cuenta o con el nombre del segundo titular.
              </p>
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderTitle}>
                PEDIDOS CON FORMA DE ENTREGA &quot;PASO A RECOGER&quot; CON PAGO
                EN LÍNEA
              </span>
            </div>
            <div className={styles.panelBody}>
              <p className={styles.panelStep}>4. Sigue los pasos del 1 al 3.</p>
              <p className={styles.panelStep}>
                5. Se te pedirá la tarjeta de crédito o débito y una
                identificación. Si la tarjeta de crédito o débito está
                personalizada, los nombres en estas deberán coincidir.
              </p>
              <p className={styles.panelStep}>
                6. Es necesario presentar el comprobante de pago impreso al
                recoger el pedido.
              </p>
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderTitle}>
                PEDIDOS CON FORMA DE ENTREGA &quot;ENVIAR A DOMICILIO&quot;
              </span>
            </div>
            <div className={styles.panelBody}>
              <p className={styles.panelStep}>7. Sigue el paso número 1.</p>
              <p className={styles.panelStep}>
                8. La paquetería te pedirá ver la tarjeta de crédito o débito y
                una identificación. Si la tarjeta de crédito o débito está
                personalizada, los nombres de estas deberán coincidir.
              </p>
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderTitle}>NOTAS</span>
            </div>
            <div className={styles.panelBody}>
              <p className={styles.panelStep}>
                1. En pedidos con envío a domicilio, no nos hacemos responsables
                por los tiempos de entrega en cada paquetería. Nuestros
                convenios cuentan con un compromiso de entrega de 1 a 3 días
                habiles, sin embargo, por circunstacia ajena a las paqueterías,
                en ocasiones la entrega puede tomar más tiempo del estimado. En
                estos casos, las circunstancias son ajenas a{" "}
                <span className={styles.brandInline}>PCINBOX</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default PayEnd;
