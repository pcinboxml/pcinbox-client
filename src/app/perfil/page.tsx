"use client";

import { useEffect, useState } from "react";
import { getAuthProfile, isAuthGoogle } from "@/app/utils/authStorage";
import useResolvedProfilePhotoUrl from "@/app/hooks/useResolvedProfilePhotoUrl";
import SidebarMiCuenta from "./../components/sidebar-mi-cuenta/SidebarMiCuenta";
import styles from "./perfil.module.css";
import usePerfil from "./usePerfil";
import { MdAutorenew } from "react-icons/md";
import Skeleton from "../components/skeleton/Skeleton";
import { useTheContext } from "../services/globalContext";
import { FcGoogle } from "react-icons/fc";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import ProfileCropperModal from "../components/profileCropperModal/ProfileCropperModal";
import PhoneNumberForm from "../components/googlePhonePrompt/PhoneNumberForm";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import SavedProfileLists from "./components/SavedProfileLists";

const MiCuenta = () => {
  const { isAuthenticated } = useAuthGuard();
  const {
    dataPerfil,
    showLineaProgress,
    catalagoCFDi,
    onRemoveAccount,
    setDataPerfil,
    onChangeUploadPhoto,
    handleUploadCroppedImage,
    cancelCropImage,
    handleDeletePhoto,
    selectedImageToCrop,
    getPhotoUser,
    getCatalagoCfdi,
  } = usePerfil();

  const { rutaImgPerfil } = useTheContext();
  const profilePhotoUrl = useResolvedProfilePhotoUrl();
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
  }, [isAuthenticated]);

  const fullName = [dataPerfil.name, dataPerfil.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();

  if (isAuthenticated === null) {
    return (
      <section className={styles.section}>
        <div className={styles.content}>
          <Skeleton />
        </div>
      </section>
    );
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  return (
    <section className={styles.section}>
      <aside className={styles.sidebarWrap}>
        <SidebarMiCuenta />
      </aside>

      <div className={styles.content}>
        <div className={styles.profileTop}>
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Mi perfil</h1>
          <p className={styles.pageSubtitle}>
            Administra tu información personal, direcciones de envío y datos de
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
                fallbackSrc="/user.jpeg"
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
                  <button
                    type="button"
                    onClick={handleDeletePhoto}
                    className={styles.photoBtnDelete}
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </div>

            <div className={styles.profileInfo}>
              <h2
                className={styles.profileName}
                title={dataPerfil.name || fullName || "Usuario PCinBOX"}
              >
                {dataPerfil.name || "Usuario PCinBOX"}
              </h2>
              {dataPerfil.lastname ? (
                <p className={styles.profileLastname} title={dataPerfil.lastname}>
                  {dataPerfil.lastname}
                </p>
              ) : null}
              <p className={styles.profileEmail}>{dataPerfil.email}</p>
            </div>
          </div>
        )}
        </div>

        {showLineaProgress ? (
          <div className={styles.fullScreenOverlay}>
            <MdAutorenew
              size={60}
              className="the-spinner"
              style={{ color: "var(--app-brand)", marginBottom: "1rem" }}
            />
            <p
              style={{
                color: "#fff",
                fontSize: "1.25rem",
                fontWeight: "600",
                letterSpacing: "0.5px",
              }}
            >
              Actualizando foto de perfil...
            </p>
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

        <SavedProfileLists catalagoCFDi={catalagoCFDi} />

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
