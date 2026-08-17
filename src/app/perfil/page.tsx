"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { getAuthProfile, getAuthUserId, isAuthGoogle } from "@/app/utils/authStorage";
import { resolveProfilePhotoUrl } from "@/app/utils/profilePhoto";
import SidebarMiCuenta from "./../components/sidebar-mi-cuenta/SidebarMiCuenta";
import styles from "./perfil.module.css";
import usePerfil from "./usePerfil";
import { MdAutorenew } from "react-icons/md";
import Skeleton from "../components/skeleton/Skeleton";
import LinearProgressComponent from "../components/linearProgress/LinearProgressComponent";
import { useTheContext } from "../services/globalContext";
import { FcGoogle } from "react-icons/fc";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import ProfileCropperModal from "../components/profileCropperModal/ProfileCropperModal";
import PhoneNumberForm from "../components/googlePhonePrompt/PhoneNumberForm";
import useAuthGuard from "../hooks/useAuthGuard";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";

const MiCuenta = () => {
  const { isAuthenticated } = useAuthGuard();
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
    setDataPerfil,
    handleOnChange,
    handleOnSelect,
    handleOnSelect2,
    onSubmit,
    onSubmit2,
    setDataAddress,
    onChangeUploadPhoto,
    handleUploadCroppedImage,
    cancelCropImage,
    handleDeletePhoto,
    selectedImageToCrop,
    getPhotoUser,
    handleOnChange2,
    getCatalagoCfdi,
    loadSavedAddressAndBilling,
  } = usePerfil();

  useBeforeUnloadGuard(loadingDataAddress || loadingDataFacturacion);

  const { rutaImgPerfil } = useTheContext();
  const { data: session } = useSession();
  const profilePhotoUrl = useMemo(
    () =>
      resolveProfilePhotoUrl(rutaImgPerfil, {
        googleImageUrl: isAuthGoogle() ? session?.user?.image : null,
        sessionEmail: session?.user?.email,
        userId: getAuthUserId(),
      }),
    [rutaImgPerfil, session?.user?.image, session?.user?.email],
  );
  const [authGoogle, setAuthGoogle] = useState<boolean | null>(null);

  useEffect(() => {
    if (isAuthGoogle()) {
      setAuthGoogle(true);
    } else if (
      typeof window !== "undefined" &&
      localStorage.getItem("authGoogle") === "false"
    ) {
      setAuthGoogle(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated !== true) return;
    getCatalagoCfdi();

    const profile = getAuthProfile();
    if (profile.email || profile.name || profile.lastname) {
      setDataPerfil({
        email: profile.email || "",
        name: profile.name || "",
        lastname: profile.lastname || "",
      });
      getPhotoUser();
    }
    void loadSavedAddressAndBilling();
  }, [isAuthenticated]);

  useEffect(() => {
    if (postalCodes.length > 0) {
      setDataAddress((prev) => ({
        ...prev,
        state: postalCodes[0].adminName1,
        city: postalCodes[0].adminName3,
      }));
    }
  }, [postalCodes, setDataAddress]);

  const fullName = [dataPerfil.name, dataPerfil.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();

  if (isAuthenticated !== true) {
    return (
      <section className={styles.section}>
        <div className={styles.content}>
          <Skeleton />
        </div>
      </section>
    );
  }

  return (
    <section className={styles.section}>
      <aside className={styles.sidebarWrap}>
        <SidebarMiCuenta />
      </aside>

      <div className={styles.content}>
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Mi perfil</h1>
          <p className={styles.pageSubtitle}>
            Administra tu información personal, dirección de envío y datos de
            facturación.
          </p>
        </header>

        {dataPerfil.email === "" ? (
          <Skeleton />
        ) : (
          <div className={styles.profileCard}>
            <div className={styles.photoWrap}>
              <ImgWithFallback
                src={profilePhotoUrl}
                alt={fullName || "Foto de perfil"}
                className={styles.photoImage}
                loading="lazy"
              />
              <div className={styles.photoOverlay}>
                <label className={styles.photoBtn}>
                  Cambiar
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={onChangeUploadPhoto}
                    className={styles.photoInput}
                  />
                </label>
                {rutaImgPerfil && (
                  <button type="button" onClick={handleDeletePhoto} className={styles.photoBtnDelete}>
                    Eliminar
                  </button>
                )}
              </div>
            </div>

            <div className={styles.profileInfo}>
              <h2 className={styles.profileName}>
                {fullName || "Usuario PCinBOX"}
              </h2>
              <p className={styles.profileEmail}>{dataPerfil.email}</p>
              {!dataAddress.street ? (
                <p className={styles.profileHint}>
                  Completa tus datos de envío para agilizar tus próximas compras.
                </p>
              ) : null}
            </div>
          </div>
        )}

        {showLineaProgress ? (
          <div className={styles.fullScreenOverlay}>
            <MdAutorenew size={60} className="the-spinner" style={{ color: "#bb3d4b", marginBottom: "1rem" }} />
            <p style={{ color: "#fff", fontSize: "1.25rem", fontWeight: "600", letterSpacing: "0.5px" }}>Actualizando foto de perfil...</p>
          </div>
        ) : null}

        {selectedImageToCrop && (
          <ProfileCropperModal
            imageSrc={selectedImageToCrop}
            onClose={cancelCropImage}
            onComplete={handleUploadCroppedImage}
          />
        )}

        <section className={styles.sectionCard}>
          <span className={styles.sectionTitle}>Datos personales</span>
          <div className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-name">
                Nombre(s)
              </label>
              <input
                id="profile-name"
                type="text"
                className={styles.control}
                value={dataPerfil.name || ""}
                readOnly
                disabled
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-lastname">
                Apellido(s)
              </label>
              <input
                id="profile-lastname"
                type="text"
                className={styles.control}
                value={dataPerfil.lastname || ""}
                readOnly
                disabled
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-email">
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                className={styles.control}
                value={dataPerfil.email || ""}
                readOnly
                disabled
              />
            </div>

            <div className={styles.profilePhone}>
              <span className={styles.profilePhoneTitle}>Contacto WhatsApp</span>
              <PhoneNumberForm variant="embedded" />
            </div>
          </div>
        </section>

        <div className={styles.formsGrid}>
          <section className={styles.sectionCard}>
            <span className={styles.sectionTitle}>Datos de envío</span>
            <form className={styles.form} onSubmit={onSubmit}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="street">
                  Calle
                </label>
                <input
                  id="street"
                  type="text"
                  className={styles.control}
                  name="street"
                  value={dataAddress.street}
                  onChange={handleOnChange}
                />
              </div>

              <div className={`${styles.field} ${styles.fieldWide}`}>
                <span className={styles.label}>Número</span>
                <div className={styles.fieldRow}>
                  <div className={styles.inlineField}>
                    <span className={styles.subLabel}>Exterior</span>
                    <input
                      type="text"
                      className={styles.control}
                      name="noExt"
                      value={dataAddress.noExt}
                      onChange={handleOnChange}
                    />
                  </div>
                  <div className={styles.inlineField}>
                    <span className={styles.subLabel}>Interior (opcional)</span>
                    <input
                      type="text"
                      className={styles.control}
                      name="noInt"
                      value={dataAddress.noInt}
                      onChange={handleOnChange}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="shipping-cp">
                  Código postal
                </label>
                <input
                  id="shipping-cp"
                  type="number"
                  name="codePostal"
                  className={styles.control}
                  onChange={handleOnChange}
                  value={
                    dataAddress.codePostal === 0 ? "" : dataAddress.codePostal
                  }
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="shipping-cologne">
                  Colonia
                </label>
                <select
                  id="shipping-cologne"
                  name="cologne"
                  className={styles.select}
                  disabled={postalCodes.length === 0}
                  onChange={handleOnSelect}
                  value={dataAddress.cologne ?? ""}
                >
                  {postalCodes.length > 0 ? (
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="shipping-state">
                  Estado
                </label>
                <select
                  id="shipping-state"
                  name="state"
                  className={styles.select}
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="shipping-city">
                  Ciudad
                </label>
                <select
                  id="shipping-city"
                  name="city"
                  className={styles.select}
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="phone1">
                  Teléfono 1
                </label>
                <input
                  id="phone1"
                  type="text"
                  className={styles.control}
                  name="phone1"
                  onChange={handleOnChange}
                  value={dataAddress.phone1}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="phone2">
                  Teléfono 2
                </label>
                <input
                  id="phone2"
                  type="text"
                  className={styles.control}
                  name="phone2"
                  onChange={handleOnChange}
                  value={dataAddress.phone2}
                  placeholder="Opcional"
                />
              </div>

              <div className={styles.formActions}>
                <button
                  type="submit"
                  disabled={loadingDataAddress}
                  className={styles.btnPrimary}
                >
                  <LoadingButtonContent loading={loadingDataAddress} spinnerSize={20}>
                    Guardar
                  </LoadingButtonContent>
                </button>
              </div>
            </form>
          </section>

          <section className={styles.sectionCard}>
            <span className={styles.sectionTitle}>Datos de facturación</span>
            <form className={styles.form} onSubmit={onSubmit2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="companyName">
                  Razón social
                </label>
                <input
                  id="companyName"
                  type="text"
                  className={styles.control}
                  name="companyName"
                  onChange={handleOnChange2}
                  value={dataFacturacion.companyName}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="rfc">
                  RFC
                </label>
                <input
                  id="rfc"
                  type="text"
                  className={styles.control}
                  name="rfc"
                  value={dataFacturacion.rfc}
                  onChange={handleOnChange2}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="cfdi">
                  Uso de CFDI
                </label>
                <select
                  id="cfdi"
                  name="CFDI"
                  className={styles.select}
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="taxRegimen">
                  Régimen fiscal
                </label>
                <select
                  id="taxRegimen"
                  name="taxRegimen"
                  className={styles.select}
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="methodPay">
                  Método de pago
                </label>
                <select
                  id="methodPay"
                  name="methodPay"
                  className={styles.select}
                  onChange={handleOnSelect2}
                  value={dataFacturacion.methodPay ?? ""}
                >
                  <option value="" disabled>
                    Selecciona una opción
                  </option>
                  <option value="Efectivo">Efectivo</option>
                  <option value="Tarjeta_de_Credito">Tarjeta de crédito</option>
                  <option value="Tarjeta_de_Debito">Tarjeta de débito</option>
                  <option value="transferencia_bancaria">
                    Transferencia bancaria
                  </option>
                </select>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="billing-cp">
                  Código postal
                </label>
                <input
                  id="billing-cp"
                  type="number"
                  className={styles.control}
                  name="codePostal"
                  value={
                    dataFacturacion.codePostal === 0
                      ? ""
                      : dataFacturacion.codePostal
                  }
                  onChange={handleOnChange2}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="billing-state">
                  Estado
                </label>
                <select
                  id="billing-state"
                  name="state"
                  className={styles.select}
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

              <div className={styles.field}>
                <label className={styles.label} htmlFor="billing-city">
                  Ciudad
                </label>
                <select
                  id="billing-city"
                  name="city"
                  className={styles.select}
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

              <div className={styles.formActions}>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  disabled={loadingDataFacturacion}
                >
                  <LoadingButtonContent
                    loading={loadingDataFacturacion}
                    spinnerSize={20}
                  >
                    Guardar
                  </LoadingButtonContent>
                </button>
              </div>
            </form>
          </section>
        </div>

        <div className={styles.dangerZone}>
          {authGoogle === true ? (
            <button
              type="button"
              className={styles.btnGoogle}
              onClick={onRemoveAccount}
            >
              <FcGoogle size={22} />
              Desvincular cuenta de Google
            </button>
          ) : authGoogle === false ? (
            <button
              type="button"
              className={styles.btnDanger}
              onClick={onRemoveAccount}
            >
              Eliminar cuenta
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default MiCuenta;
