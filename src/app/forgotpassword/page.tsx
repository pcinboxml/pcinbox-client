"use client";

import styles from "./forgotpassword.module.css";
import useForgotPassword from "./useForgotPassword";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import {
  FieldError,
  invalidFieldClass,
} from "../utils/formFieldValidation";
import { Lock, Mail } from "lucide-react";

const ForgotPassword = () => {
  const {
    emailR,
    handleInputChange,
    loading,
    handleClick,
    handleKeyup,
    fieldErrors,
  } = useForgotPassword();

  useBeforeUnloadGuard(loading);

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.head}>
          <h1 className={styles.headTitle}>Recuperar Contraseña</h1>
        </header>

        <section className={styles.card} aria-labelledby="forgot-heading">
          <div className={styles.iconWrap} aria-hidden>
            <Lock className={styles.lockIcon} strokeWidth={2.25} />
          </div>

          <h2 id="forgot-heading" className={styles.title}>
            ¿Olvidaste tu contraseña?
          </h2>
          <p className={styles.subtitle}>
            Te enviaremos un correo con instrucciones para recuperarla
          </p>

          <form className={styles.form} onSubmit={handleClick} noValidate>
            <div className={styles.field}>
              <label className={styles.srOnly} htmlFor="forgot-password-email">
                Correo electrónico
              </label>
              <div
                className={`${styles.inputGroup} ${
                  fieldErrors.email ? styles.inputGroupInvalid : ""
                }`}
              >
                <span className={styles.inputIcon} aria-hidden>
                  <Mail size={16} />
                </span>
                <input
                  id="forgot-password-email"
                  className={`${styles.input} ${invalidFieldClass(
                    Boolean(fieldErrors.email),
                  )}`}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Correo electrónico"
                  onKeyUp={handleKeyup}
                  onChange={handleInputChange}
                  value={emailR}
                  data-cy="forgot-password-email"
                  aria-invalid={Boolean(fieldErrors.email) || undefined}
                  aria-describedby={
                    fieldErrors.email ? "forgot-password-email-error" : undefined
                  }
                />
              </div>
              <FieldError
                id="forgot-password-email-error"
                message={fieldErrors.email}
              />
            </div>

            <button
              className={styles.button}
              type="submit"
              disabled={loading}
              data-cy="forgot-password-submit"
            >
              <LoadingButtonContent loading={loading} spinnerSize={20}>
                Enviar correo
              </LoadingButtonContent>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};

export default ForgotPassword;
