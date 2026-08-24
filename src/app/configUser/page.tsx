"use client";

import "./configUser.css";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import useConfigUser from "./useConfigUser";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import { isAuthGoogle } from "../utils/authStorage";

const ConfigUser = () => {
  const { isAuthenticated } = useAuthGuard();
  const {
    userInfo,
    handleChangePassword,
    handleGoToProfile,
    handleContactSupport,
    handleResetLocalPreferences,
  } = useConfigUser();

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  const displayName =
    [userInfo.name, userInfo.lastname].filter(Boolean).join(" ") ||
    "Usuario";
  const isGoogle = isAuthGoogle();

  return (
    <section className="w-full flex flex-col lg:flex-row">
      <div className="hidden lg:block w-[280px] shrink-0 border pr-4">
        <SidebarMiCuenta />
      </div>

      <div className="w-full lg:flex-grow p-4 md:p-6">
        <div className="page-header mb-6">
          <h1 className="page-title">Ajustes</h1>
          <p className="page-subtitle">
            Administra tu cuenta y preferencias de la tienda
          </p>
        </div>

        <div className="settings-grid">
          <div className="settings-card">
            <div className="card-header">
              <div className="card-icon">👤</div>
              <h2 className="card-title">Cuenta</h2>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Nombre</div>
                <div className="setting-description">{displayName}</div>
              </div>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Email</div>
                <div className="setting-description">
                  {userInfo.email || "No disponible"}
                </div>
              </div>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Número de cliente</div>
                <div className="setting-description">
                  {userInfo.idUser ? `000${userInfo.idUser}` : "—"}
                </div>
              </div>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Perfil y direcciones</div>
                <div className="setting-description">
                  Actualiza foto, envío y facturación
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleGoToProfile}
              >
                Ir a mi perfil
              </button>
            </div>

            {!isGoogle ? (
              <div className="setting-option">
                <div className="setting-info">
                  <div className="setting-label">Contraseña</div>
                  <div className="setting-description">
                    Cambiar contraseña de acceso
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleChangePassword}
                >
                  Cambiar
                </button>
              </div>
            ) : null}
          </div>

          <div className="settings-card">
            <div className="card-header">
              <div className="card-icon">⚙️</div>
              <h2 className="card-title">Preferencias locales</h2>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Restablecer preferencias</div>
                <div className="setting-description">
                  Limpia datos guardados en este navegador sin cerrar sesión
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleResetLocalPreferences}
              >
                Restablecer
              </button>
            </div>
          </div>

          <div className="settings-card">
            <div className="card-header">
              <div className="card-icon">💬</div>
              <h2 className="card-title">Soporte</h2>
            </div>

            <div className="setting-option">
              <div className="setting-info">
                <div className="setting-label">Contactar soporte</div>
                <div className="setting-description">
                  Escríbenos si necesitas ayuda con tu cuenta o pedidos
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleContactSupport}
              >
                Contactar
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConfigUser;
