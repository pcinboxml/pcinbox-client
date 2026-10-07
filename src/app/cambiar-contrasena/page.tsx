"use client";

import { Eye, EyeClosed } from "lucide-react";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import styles from "./cambiar-contrasena.module.css";
import useCambiarContrasena from "./useCambiarContrasena";
import PasswordStrengthBar from "../components/password-strength-bar/PasswordStrengthBar";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import {
  FieldError,
  invalidFieldClass,
} from "../utils/formFieldValidation";

const CambiarContrasena = () => {
  const { isAuthenticated } = useAuthGuard();
  const {
    handleInputChange,
    handleShowPassword,
    onSubmit,
    dataForm,
    loadingChangePassword,
    typeStrength,
    fieldErrors,
  } = useCambiarContrasena();

  useBeforeUnloadGuard(loadingChangePassword);

  if (isAuthenticated === null) {
    return <AccountLoading label="Cargando..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  return (
    <section className={styles.section}>
      <div className={styles.sidebarPanel}>
        <SidebarMiCuenta />
      </div>

      <div className={styles.contentPanel}>
        <div>
          <span
            className="text-[var(--app-brand)] font-bold my-3 block text-center"
            style={{ fontSize: "20px" }}
          >
            Cambiar contraseña
          </span>

          <div className={styles.containerForm}>
            <form className="w-[500px] m-auto" onSubmit={onSubmit}>
              <div className="grid grid-cols-[180px_1fr] gap-2 items-start mt-4 relative">
                <label
                  htmlFor="currentPassword"
                  className="text-[#808080] text-base text-end pt-2"
                >
                  Contraseña actual:
                </label>

                <div className="relative">
                  <input
                    id="currentPassword"
                    type={
                      dataForm.currentPassword.showPassword
                        ? "text"
                        : "password"
                    }
                    name="currentPassword"
                    onChange={handleInputChange}
                    value={dataForm.currentPassword.value}
                    className={`form-control ${styles.inputPassword} w-full px-2 py-1 border rounded ${invalidFieldClass(Boolean(fieldErrors.currentPassword))}`}
                    aria-invalid={
                      Boolean(fieldErrors.currentPassword) || undefined
                    }
                    aria-describedby={
                      fieldErrors.currentPassword
                        ? "currentPassword-error"
                        : undefined
                    }
                  />

                  <button
                    type="button"
                    className={styles.eye}
                    onClick={() => handleShowPassword("currentPassword")}
                  >
                    {!dataForm.currentPassword.showPassword ? (
                      <Eye size={21} />
                    ) : (
                      <EyeClosed size={21} />
                    )}
                  </button>
                  <FieldError
                    id="currentPassword-error"
                    message={fieldErrors.currentPassword}
                  />
                </div>
              </div>

              <div className="grid grid-cols-[180px_1fr] gap-2 items-start mt-4 relative">
                <label
                  htmlFor="newPassword"
                  className="text-[#808080] text-base shrink-0 text-end pt-2"
                >
                  Nueva Contraseña:
                </label>

                <div className="relative">
                  <input
                    id="newPassword"
                    type={
                      dataForm.newPassword.showPassword ? "text" : "password"
                    }
                    name="newPassword"
                    onChange={handleInputChange}
                    value={dataForm.newPassword.value}
                    className={`form-control ${styles.inputPassword} ${invalidFieldClass(Boolean(fieldErrors.newPassword))}`}
                    aria-invalid={Boolean(fieldErrors.newPassword) || undefined}
                    aria-describedby={
                      fieldErrors.newPassword ? "newPassword-error" : undefined
                    }
                  />
                  <button
                    type="button"
                    className={styles.eye}
                    onClick={() => handleShowPassword("newPassword")}
                  >
                    {!dataForm.newPassword.showPassword ? (
                      <Eye size={21} />
                    ) : (
                      <EyeClosed size={21} />
                    )}
                  </button>
                  <FieldError
                    id="newPassword-error"
                    message={fieldErrors.newPassword}
                  />
                </div>
              </div>

              <div className="grid grid-cols-[180px_1fr] gap-2 items-start mt-4 relative">
                <label
                  htmlFor="confirmPassword"
                  className="text-[#808080] text-base mx-2 shrink-0 text-end pt-2"
                >
                  Confirmar Nueva <br /> Contraseña:
                </label>

                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={
                      dataForm.confirmPassword.showPassword
                        ? "text"
                        : "password"
                    }
                    name="confirmPassword"
                    onChange={handleInputChange}
                    value={dataForm.confirmPassword.value}
                    className={`form-control ${styles.inputPassword} ${invalidFieldClass(Boolean(fieldErrors.confirmPassword))}`}
                    aria-invalid={
                      Boolean(fieldErrors.confirmPassword) || undefined
                    }
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? "confirmPassword-error"
                        : undefined
                    }
                  />

                  <button
                    type="button"
                    className={styles.eye}
                    id="eyeEnd"
                    onClick={() => handleShowPassword("confirmPassword")}
                  >
                    {!dataForm.confirmPassword.showPassword ? (
                      <Eye size={21} />
                    ) : (
                      <EyeClosed size={21} />
                    )}
                  </button>
                  <FieldError
                    id="confirmPassword-error"
                    message={fieldErrors.confirmPassword}
                  />
                </div>
              </div>

              {typeStrength != "" ? (
                <div className={`${styles.containerStrength} mt-4`}>
                  <span>Seguridad de contraseña</span>
                  <PasswordStrengthBar strength={typeStrength} />
                </div>
              ) : null}

              <div className="grid grid-cols-[180px_1fr_auto] gap-2 items-center mt-4 relative">
                <label htmlFor=""></label>
                <button
                  type="submit"
                  className="bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold text-center p-2 rounded"
                  disabled={loadingChangePassword}
                >
                  <LoadingButtonContent loading={loadingChangePassword}>
                    Cambiar contraseña
                  </LoadingButtonContent>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CambiarContrasena;
