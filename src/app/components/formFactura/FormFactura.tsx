"use client";

import useFormFactura from "./useFormFactura";
import { useEffect } from "react";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import {
  FieldError,
  invalidFieldClass,
} from "../../utils/formFieldValidation";

const FormFactura = () => {
  const {
    onSubmit2,
    dataFacturacion,
    handleOnChange2,
    catalagoCFDi,
    handleOnSelect2,
    getCatalagoCfdi,
    postalCodes2,
    loadingDataFacturacion,
    billingFieldErrors,
    postalCodeInput,
    loadingPostalCode,
  } = useFormFactura();

  useEffect(() => {
    getCatalagoCfdi();
  }, []);

  return (
    <form
      className="app-modal-split"
      onSubmit={onSubmit2}
    >
      <div className="app-modal-scroll px-5 py-4">
        <span className="text-[var(--app-brand)] text-xl font-bold">
          Datos de Facturación
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="factura-companyName" className="text-[#808080] text-base">
              Razón social:
            </label>
            <input
              id="factura-companyName"
              type="text"
              className={`form-control ${invalidFieldClass(Boolean(billingFieldErrors.companyName))}`}
              name="companyName"
              onChange={handleOnChange2}
              value={dataFacturacion?.companyName}
              aria-invalid={Boolean(billingFieldErrors.companyName) || undefined}
              aria-describedby={
                billingFieldErrors.companyName
                  ? "factura-companyName-error"
                  : undefined
              }
            />
            <FieldError
              id="factura-companyName-error"
              message={billingFieldErrors.companyName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="factura-rfc" className="text-[#808080] text-base">
              RFC:
            </label>
            <input
              id="factura-rfc"
              type="text"
              className={`form-control ${invalidFieldClass(Boolean(billingFieldErrors.rfc))}`}
              name="rfc"
              value={dataFacturacion?.rfc}
              onChange={handleOnChange2}
              aria-invalid={Boolean(billingFieldErrors.rfc) || undefined}
              aria-describedby={
                billingFieldErrors.rfc ? "factura-rfc-error" : undefined
              }
            />
            <FieldError id="factura-rfc-error" message={billingFieldErrors.rfc} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="factura-cfdi" className="text-[#808080] text-base">
              Uso de CFDI:
            </label>
            <select
              id="factura-cfdi"
              name="CFDI"
              className={`form-select ${invalidFieldClass(Boolean(billingFieldErrors.CFDI))}`}
              disabled={catalagoCFDi == null}
              onChange={handleOnSelect2}
              value={dataFacturacion.CFDI ?? ""}
              aria-invalid={Boolean(billingFieldErrors.CFDI) || undefined}
              aria-describedby={
                billingFieldErrors.CFDI ? "factura-cfdi-error" : undefined
              }
            >
              {catalagoCFDi ? (
                <>
                  <option value="" disabled>
                    Selecciona una opción
                  </option>
                  {catalagoCFDi.usosCFDI.map((item) => (
                    <option key={item.clave} value={item.clave}>
                      {item.descripcion}
                    </option>
                  ))}
                </>
              ) : (
                <option value="">Selecciona una opción</option>
              )}
            </select>
            <FieldError id="factura-cfdi-error" message={billingFieldErrors.CFDI} />
          </div>

          <div className="min-w-0">
            <label htmlFor="factura-taxRegimen" className="text-[#808080] text-base">
              Régimen Fiscal:
            </label>
            <select
              id="factura-taxRegimen"
              name="taxRegimen"
              className={`form-select ${invalidFieldClass(Boolean(billingFieldErrors.taxRegimen))}`}
              disabled={catalagoCFDi == null}
              onChange={handleOnSelect2}
              value={dataFacturacion.taxRegimen}
              aria-invalid={Boolean(billingFieldErrors.taxRegimen) || undefined}
              aria-describedby={
                billingFieldErrors.taxRegimen
                  ? "factura-taxRegimen-error"
                  : undefined
              }
            >
              {catalagoCFDi ? (
                <>
                  <option value="" disabled>
                    Selecciona una opción
                  </option>
                  {catalagoCFDi.regimenesFiscales.map((item) => (
                    <option key={item.clave} value={item.clave}>
                      {item.descripcion}
                    </option>
                  ))}
                </>
              ) : (
                <option value="">Selecciona una opción</option>
              )}
            </select>
            <FieldError
              id="factura-taxRegimen-error"
              message={billingFieldErrors.taxRegimen}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="factura-methodPay" className="text-[#808080] text-base">
              Método de pago:
            </label>
            <select
              id="factura-methodPay"
              name="methodPay"
              className={`form-select ${invalidFieldClass(Boolean(billingFieldErrors.methodPay))}`}
              onChange={handleOnSelect2}
              value={dataFacturacion.methodPay ?? ""}
              aria-invalid={Boolean(billingFieldErrors.methodPay) || undefined}
              aria-describedby={
                billingFieldErrors.methodPay
                  ? "factura-methodPay-error"
                  : undefined
              }
            >
              <option value="" disabled>
                Selecciona una opción
              </option>
              <option value="Efectivo">Efectivo</option>
              <option value="Tarjeta_de_Credito">Tarjeta de credito</option>
              <option value="Tarjeta_de_Debito">Tarjeta de debito</option>
              <option value="transferencia_bancaria">
                Transferencia bancaria
              </option>
            </select>
            <FieldError
              id="factura-methodPay-error"
              message={billingFieldErrors.methodPay}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="factura-cp" className="text-[#808080] text-base">
              Código Postal *:
            </label>
            <input
              id="factura-cp"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              className={`form-control ${invalidFieldClass(Boolean(billingFieldErrors.codePostal))}`}
              name="codePostal"
              value={postalCodeInput}
              onChange={handleOnChange2}
              disabled={loadingPostalCode}
              aria-invalid={Boolean(billingFieldErrors.codePostal) || undefined}
              aria-describedby={
                billingFieldErrors.codePostal
                  ? "factura-cp-error"
                  : loadingPostalCode
                    ? "factura-cp-loading"
                    : undefined
              }
            />
            {loadingPostalCode ? (
              <span
                id="factura-cp-loading"
                className="text-xs text-gray-500 dark:text-zinc-400 mt-1 block"
              >
                Consultando código postal…
              </span>
            ) : null}
            <FieldError
              id="factura-cp-error"
              message={billingFieldErrors.codePostal}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="factura-state" className="text-[#808080] text-base">
              Estado:
            </label>
            <select
              id="factura-state"
              name="state"
              className={`form-select ${invalidFieldClass(Boolean(billingFieldErrors.state))}`}
              disabled={(postalCodes2?.length ?? 0) === 0 || loadingPostalCode}
              onChange={handleOnSelect2}
              value={dataFacturacion.state ?? ""}
              aria-invalid={Boolean(billingFieldErrors.state) || undefined}
              aria-describedby={
                billingFieldErrors.state ? "factura-state-error" : undefined
              }
            >
              {(postalCodes2?.length ?? 0) > 0 ? (
                <option value={postalCodes2[0]?.adminName1 || ""}>
                  {postalCodes2[0]?.adminName1 || "Selecciona un estado"}
                </option>
              ) : (
                <option value="">Selecciona un estado</option>
              )}
            </select>
            <FieldError
              id="factura-state-error"
              message={billingFieldErrors.state}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="factura-city" className="text-[#808080] text-base">
              Ciudad:
            </label>
            <select
              id="factura-city"
              name="city"
              className={`form-select ${invalidFieldClass(Boolean(billingFieldErrors.city))}`}
              disabled={(postalCodes2?.length ?? 0) === 0 || loadingPostalCode}
              onChange={handleOnSelect2}
              value={dataFacturacion.city ?? ""}
              aria-invalid={Boolean(billingFieldErrors.city) || undefined}
              aria-describedby={
                billingFieldErrors.city ? "factura-city-error" : undefined
              }
            >
              {(postalCodes2?.length ?? 0) > 0 ? (
                <option
                  value={
                    postalCodes2[0]?.adminName3 || postalCodes2[0]?.adminName2
                  }
                >
                  {postalCodes2[0]?.adminName3 || postalCodes2[0]?.adminName2}
                </option>
              ) : (
                <option value="">Selecciona una ciudad</option>
              )}
            </select>
            <FieldError
              id="factura-city-error"
              message={billingFieldErrors.city}
            />
          </div>
        </div>
      </div>

      <div className="app-modal-actions">
        <button
          type="submit"
          className="w-full min-h-[42px] p-2 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold disabled:opacity-60 disabled:cursor-not-allowed"
          style={{ borderRadius: "10px" }}
          disabled={loadingDataFacturacion}
        >
          <LoadingButtonContent loading={loadingDataFacturacion} spinnerSize={20}>
            Guardar
          </LoadingButtonContent>
        </button>
      </div>
    </form>
  );
};

export default FormFactura;
