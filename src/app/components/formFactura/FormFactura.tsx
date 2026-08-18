"use client";

import useFormFactura from "./useFormFactura";
import { useEffect } from "react";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";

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
  } = useFormFactura();

  useEffect(() => {
    getCatalagoCfdi();
  }, []);

  return (
    <form
      className="flex flex-col flex-1 min-h-0 w-full min-w-0 overflow-hidden"
      onSubmit={onSubmit2}
    >
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-4">
        <span className="text-[#BB3D4B] text-xl font-bold">
          Datos de Facturación
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Razón social:
            </label>
            <input
              type="text"
              className="form-control"
              name="companyName"
              onChange={handleOnChange2}
              value={dataFacturacion?.companyName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              RFC:
            </label>
            <input
              type="text"
              className="form-control"
              name="rfc"
              value={dataFacturacion?.rfc}
              onChange={handleOnChange2}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Uso de CFDI:
            </label>
            <select
              name="CFDI"
              className="form-select"
              disabled={catalagoCFDi == null}
              onChange={handleOnSelect2}
              value={dataFacturacion.CFDI ?? ""}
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
          </div>

          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Régimen Fiscal:
            </label>
            <select
              name="taxRegimen"
              className="form-select"
              disabled={catalagoCFDi == null}
              onChange={handleOnSelect2}
              value={dataFacturacion.taxRegimen}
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
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Método de pago:
            </label>
            <select
              name="methodPay"
              className="form-select"
              onChange={handleOnSelect2}
              value={dataFacturacion.methodPay ?? ""}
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
          </div>
          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Código Postal *:
            </label>
            <input
              type="number"
              className="form-control"
              name="codePostal"
              value={
                dataFacturacion?.codePostal == 0
                  ? ""
                  : dataFacturacion?.codePostal
              }
              onChange={handleOnChange2}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start mt-3 min-w-0">
          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Estado:
            </label>
            <select
              name="state"
              className="form-select"
              disabled={postalCodes2.length === 0}
              onChange={handleOnSelect2}
              value={dataFacturacion.state ?? ""}
            >
              <option value="">
                {postalCodes2.length > 0
                  ? postalCodes2[0].adminName1
                  : "Selecciona un estado"}
              </option>
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="" className="text-[#808080] text-base">
              Ciudad:
            </label>
            <select
              name="city"
              className="form-select"
              disabled={postalCodes2.length === 0}
              onChange={handleOnSelect2}
              value={dataFacturacion.city ?? ""}
            >
              {postalCodes2.length > 0 ? (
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
          </div>
        </div>
      </div>

      <div className="shrink-0 px-5 pt-4 pb-5 border-t border-gray-200 bg-white">
        <button
          type="submit"
          className="w-full min-h-[42px] p-2 bg-[#BB3D4B] text-white font-bold disabled:opacity-60 disabled:cursor-not-allowed"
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
