"use client";

import { useEffect, useState } from "react";
import SidebarMiCuenta from "./../components/sidebar-mi-cuenta/SidebarMiCuenta";
import styles from "./perfil.module.css";
import usePerfil from "./usePerfil";
import { MdAutorenew } from "react-icons/md";
import LinearProgressComponent from "../components/linearProgress/LinearProgressComponent";
import { useTheContext } from "../services/globalContext";
import { FcGoogle } from "react-icons/fc";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import { Alert } from "@mui/material";

const MiCuenta = () => {
  const {
    dataPerfil,
    dataAddress,
    postalCodes,
    loadingDataAddress,
    showLineaProgress,
    postalCodes2,
    dataFacturacion,
    catalagoCFDi,
    loadingDataFacturacion,

    onRemoveAccount,
    handleOnChange,
    handleOnSelect,
    handleOnSelect2,
    onSubmit,
    onSubmit2,
    setDataAddress,
    onChangeUploadPhoto,
    getPhotoUser,
    handleOnChange2,
    getCatalagoCfdi,
    loadProfileFromStorage,
    loadSavedAddressAndBilling,
  } = usePerfil();

  const { isAuthenticated } = useAuthGuard();
  const { rutaImgPerfil } = useTheContext();
  const [authGoogle, setAuthGoogle] = useState<boolean | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    if (
      localStorage.getItem("authGoogle") &&
      localStorage.getItem("authGoogle") == "true"
    ) {
      setAuthGoogle(true);
    } else if (
      localStorage.getItem("authGoogle") &&
      localStorage.getItem("authGoogle") == "false"
    ) {
      setAuthGoogle(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    getCatalagoCfdi();
    const hasProfile = loadProfileFromStorage();
    if (hasProfile) {
      getPhotoUser();
    }
    loadSavedAddressAndBilling();
    setProfileLoaded(true);
  }, [isAuthenticated]);

  useEffect(() => {
    if (postalCodes.length > 0) {
      setDataAddress((prev) => ({
        ...prev,
        state: postalCodes.length > 0 ? postalCodes[0].adminName1 : "",
        city: postalCodes.length > 0 ? postalCodes[0].adminName3 : "",
      }));
    }
  }, [postalCodes]);

  if (isAuthenticated === null || !profileLoaded) {
    return <AccountLoading label="Cargando perfil..." />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <section className={styles.section}>
      <div className="w-[280px] border ">
        <SidebarMiCuenta />
      </div>

      <div className="w-[80%] border p-3">
        {!dataPerfil.email && !dataPerfil.name ? (
          <Alert severity="info" className="mb-3">
            No se encontraron datos de perfil en tu sesión. Cierra sesión e
            ingresa de nuevo si el problema persiste.
          </Alert>
        ) : (
          <div
            className={`${styles.containerCar} border flex p-2  min-h-[150px]`}
            style={{
              // width: !dataAddress.street ? "500px" : "100%",
              width: "500px",
            }}
          >
            <div
              className={`containerPhoto w-[150px] h-[auto] ${
                // dataPerfil.email ? "m-auto" : ""
                ""
              }`}
            >
              <div className="border p-2 relative h-[auto]">
                <div
                  className="capa absolute top-0 left-0 right-0 bottom-0 flex justify-center items-center"
                  style={{ background: "rgba(255,255,255,0.4)" }}
                >
                  <button
                    className="p-2 bg-[#A67845] text-[white] w-[70%] relative"
                    style={{ fontWeight: "bold" }}
                  >
                    <input
                      type="file"
                      onChange={onChangeUploadPhoto}
                      className="absolute top-0 left-0 bottom-0 right-0 opacity-0 cursor-pointer"
                    />
                    Foto
                  </button>
                </div>

                <img
                  src={rutaImgPerfil == "" ? "/user.jpeg" : rutaImgPerfil}
                  width="150"
                  height="150"
                  style={{ objectFit: "contain" }}
                  loading="lazy"
                />
              </div>
            </div>
            {/* 
            {!dataAddress.street ? ( */}
            <div className="containerData flex flex-col items-center p-2 w-[300px]">
              <span
                className="block text-center"
                style={{ fontWeight: "bold", color: "#BB3D4B" }}
              >
                ¡Termina tu perfil!
              </span>

              <p className="text-center mt-2">
                Por favor completa tus datos para empezar
              </p>

              <div
                className="p-2 bg-[#A67845] text-[white] w-[150px]"
                style={{ fontWeight: "bold" }}
              >
                <span className="block text-center">Perfil</span>
              </div>
            </div>
            {/* ) : null} */}
          </div>
        )}

        {showLineaProgress ? (
          <>
            <br />
            <LinearProgressComponent />
          </>
        ) : null}

        <div className={`${styles.containerDatosPersonales} mt-3`}>
          <span className="text-[#BB3D4B] text-xl font-bold">
            Datos Personales
          </span>

          <form className="my-3 mx-auto">
            <div className="grid grid-cols-[180px_1fr_auto] gap-2 items-center mt-4 relative">
              <label htmlFor="" className="text-[#808080] text-base text-end">
                Nombre(s):
              </label>
              <input
                type="text"
                className="form-control"
                value={dataPerfil.name || ""}
                readOnly
                disabled
              />
            </div>

            <div className="grid grid-cols-[180px_1fr_auto] gap-2 items-center mt-4 relative">
              <label htmlFor="" className="text-[#808080] text-base text-end">
                Apellido(s):
              </label>
              <input
                type="text"
                className="form-control"
                value={dataPerfil.lastname || ""}
                readOnly
                disabled
              />
            </div>

            <div className="grid grid-cols-[180px_1fr_auto] gap-2 items-center mt-4 relative">
              <label htmlFor="" className="text-[#808080] text-base text-end">
                Email:
              </label>
              <input
                type="email"
                className="form-control"
                value={dataPerfil.email || ""}
                readOnly
                disabled
              />
            </div>
          </form>
        </div>

        <div
          className={`w-full grid grid-cols-[1fr_1fr] ${styles.containerDataEnvioYfacturacion}`}
        >
          <div
            className="container-datos-envio px-3"
            style={{ marginTop: "70px" }}
          >
            <span className="text-[#BB3D4B] text-xl font-bold">
              Datos de Envío
            </span>

            <form className="w-[100%] my-3 mx-auto" onSubmit={onSubmit}>
              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Calle:
                </label>
                <input
                  type="text"
                  className="form-control"
                  name="street"
                  value={dataAddress?.street}
                  onChange={handleOnChange}
                />
              </div>

              <div className="grid grid-cols-[auto_auto] gap-2 items-end justify-end mt-4 relative">
                <div
                  className="flex justify-center"
                  style={{ alignItems: "flex-end" }}
                >
                  <label
                    htmlFor=""
                    className="text-[#808080] text-base mx-2 block"
                  >
                    Número Ext:
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="noExt"
                    value={dataAddress?.noExt}
                    onChange={handleOnChange}
                  />
                </div>
                <div
                  className="flex justify-center"
                  style={{ alignItems: "flex-end" }}
                >
                  <label htmlFor="" className="text-[#808080] text-base mx-2">
                    Interior: (opcional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="noInt"
                    value={dataAddress?.noInt}
                    onChange={handleOnChange}
                  />
                </div>
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Código Postal:
                </label>

                <input
                  type="number"
                  name="codePostal"
                  className="form-control"
                  onChange={handleOnChange}
                  value={
                    dataAddress?.codePostal == 0 ? "" : dataAddress?.codePostal
                  }
                />
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Colonia:
                </label>

                <select
                  name="cologne"
                  className="form-select"
                  disabled={postalCodes.length == 0}
                  onChange={handleOnSelect}
                  value={dataAddress.cologne ?? ""}
                >
                  {postalCodes && postalCodes.length > 0 ? (
                    <>
                      <option value="">Selecciona una colonia</option>
                      {postalCodes.map((pCodes) => (
                        <option key={pCodes.placeName} value={pCodes.placeName}>
                          {pCodes.placeName}
                        </option>
                      ))}
                    </>
                  ) : (
                    <option value="">Selecciona una colonia</option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Estado:
                </label>

                <select
                  name="state"
                  className="form-select"
                  disabled={postalCodes.length === 0}
                  onChange={handleOnSelect}
                  value={dataAddress.state ?? ""}
                >
                  <option value="">
                    {postalCodes.length > 0
                      ? postalCodes[0].adminName1
                      : "Selecciona un estado"}
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Ciudad:
                </label>
                <select
                  name="city"
                  className="form-select"
                  disabled={postalCodes.length === 0}
                  onChange={handleOnSelect}
                  value={dataAddress.city ?? ""}
                >
                  {postalCodes.length > 0 ? (
                    <option
                      value={
                        postalCodes[0]?.adminName3 || postalCodes[0]?.adminName2
                      }
                    >
                      {postalCodes[0].adminName3 || postalCodes[0]?.adminName2}
                    </option>
                  ) : (
                    <option value="">Selecciona una ciudad</option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Teléfono 1:
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="phone1"
                  onChange={handleOnChange}
                  value={dataAddress?.phone1}
                />
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
                  Teléfono 2: <br /> (opcional)
                </label>

                <input
                  type="text"
                  className="form-control"
                  name="phone2"
                  onChange={handleOnChange}
                  value={dataAddress?.phone2}
                />
              </div>

              <div
                className={`grid grid-cols-[auto] gap-2 items-center mt-4 relative ${styles.containerBtnGuardar1}`}
              >
                <button
                  type="submit"
                  disabled={loadingDataAddress}
                  className="p-2 bg-[#BB3D4B] text-white font-bold mt-4"
                  style={{ borderRadius: "10px" }}
                >
                  {loadingDataAddress ? (
                    <MdAutorenew size={20} className="m-auto the-spinner" />
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </form>
          </div>

          <div
            className="container-datos-facturacion px-3"
            style={{ marginTop: "70px" }}
          >
            <span className="text-[#BB3D4B] text-xl font-bold">
              Datos de Facturación
            </span>
            <form className="w-[100%] my-3 mx-auto" onSubmit={onSubmit2}>
              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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
                  {/* <option value="Mercado_Pago">Mercado Pago</option> */}
                </select>
              </div>
              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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

              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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
              <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
                <label htmlFor="" className="text-[#808080] text-base text-end">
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
                        postalCodes2[0]?.adminName3 ||
                        postalCodes2[0]?.adminName2
                      }
                    >
                      {postalCodes2[0]?.adminName3 ||
                        postalCodes2[0]?.adminName2}
                    </option>
                  ) : (
                    <option value="">Selecciona una ciudad</option>
                  )}
                </select>
              </div>

              <div
                className={`grid grid-cols-[auto] gap-2  mt-4 relative ${styles.containerBtnGuardar2}`}
              >
                <button
                  type="submit"
                  className="p-2 bg-[#BB3D4B] text-white font-bold mt-4"
                  style={{ borderRadius: "10px" }}
                  disabled={loadingDataFacturacion}
                >
                  {loadingDataFacturacion ? (
                    <MdAutorenew size={20} className="m-auto the-spinner" />
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="mt-5">
          {authGoogle == true ? (
            <button
              type="button"
              className="border w-[auto] flex justify-center gap-2 items-center p-2"
              onClick={onRemoveAccount}
              // disabled={loadingRemoveAccount}
            >
              {/* {loadingRemoveAccount ? (
                <MdAutorenew size={20} className="m-auto the-spinner" />
              ) : ( */}
              <>
                <FcGoogle size={22} />
                Desvincular cuenta de Google
              </>
              {/* )} */}
            </button>
          ) : (
            <button
              className="cursor-pointer w-[auto] p-2 rounded text-white font-bold bg-[#bb3d4b]"
              // disabled={loadingRemoveAccount}
              type="button"
              onClick={onRemoveAccount}
            >
              {/* {loadingRemoveAccount ? (
                <MdAutorenew size={20} className="m-auto the-spinner" />
              ) : ( */}
              Eliminar cuenta
              {/* )} */}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

export default MiCuenta;
