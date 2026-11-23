"use client";
import styles from "./register.module.css";
import useRegister from "./useRegister";
import PasswordStrengthBar from "../components/password-strength-bar/PasswordStrengthBar";
import { FcGoogle } from "react-icons/fc";
import { Eye, EyeClosed } from "lucide-react";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import LoadingButtonContent from "../components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "../hooks/useBeforeUnloadGuard";
import {
  FieldError,
  invalidFieldClass,
} from "../utils/formFieldValidation";

const Register = () => {
  const {
    formData,
    handleInputChange,
    handleSubmit,
    setShowConfirmPassword,
    setShowPassword,
    showConfirmPassword,
    showPassword,
    typeStrength,
    loadingRegister,
    loadingRegisterGoogle,
    handleRegisterGoogle,
    fieldErrors,
  } = useRegister();

  useBeforeUnloadGuard(loadingRegister || loadingRegisterGoogle);

  return (
    <section className={styles.section}>
      <div className={styles.containerImg}>
        <ImgWithFallback
          className={styles.img}
          src="/pc_gamer.jpeg"
          alt=""
          loading="lazy"
        />
      </div>

      <div className={styles.containerForm}>
        <header className={styles.theHead}>
          <p className={styles.headMarketing}>
            PCinbox tu mejor opción para empezar a armar tu PC Gamer. Contamos
            con los mejores dispositivos para tu equipo.
          </p>
          <h1 className={styles.headTitle}>¡Crea tu cuenta!</h1>
          <p className={styles.headHint}>
            Te enviaremos un código a tu correo para verificarlo.
          </p>
        </header>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.nameRow}>
            <div className={styles.field}>
              <input
                id="name"
                type="text"
                placeholder="Nombre(s)"
                name="name"
                value={formData.name}
                className={`${styles.input} ${invalidFieldClass(Boolean(fieldErrors.name))}`}
                onChange={handleInputChange}
                aria-invalid={Boolean(fieldErrors.name) || undefined}
                aria-describedby={fieldErrors.name ? "name-error" : undefined}
              />
              <FieldError id="name-error" message={fieldErrors.name} />
            </div>

            <div className={styles.field}>
              <input
                id="lastname"
                type="text"
                name="lastname"
                value={formData.lastname}
                placeholder="Apellidos"
                className={`${styles.input} ${invalidFieldClass(Boolean(fieldErrors.lastname))}`}
                onChange={handleInputChange}
                aria-invalid={Boolean(fieldErrors.lastname) || undefined}
                aria-describedby={
                  fieldErrors.lastname ? "lastname-error" : undefined
                }
              />
              <FieldError id="lastname-error" message={fieldErrors.lastname} />
            </div>
          </div>

          <div className={styles.field}>
            <div className={styles.phoneRow}>
              <select
                name="lada"
                value={formData.lada}
                onChange={handleInputChange}
                className={styles.ladaSelect}
                aria-label="Lada"
              >
                <option value="+52">+52</option>
                <option value="+1">+1</option>
                <option value="+34">+34</option>
                <option value="+54">+54</option>
                <option value="+57">+57</option>
                <option value="+56">+56</option>
                <option value="+51">+51</option>
                <option value="+58">+58</option>
              </select>
              <input
                id="phone"
                type="tel"
                name="phone"
                maxLength={10}
                value={formData.phone}
                placeholder="Teléfono"
                className={`${styles.input} ${styles.phoneInput} ${invalidFieldClass(Boolean(fieldErrors.phone))}`}
                aria-invalid={Boolean(fieldErrors.phone) || undefined}
                aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^\d*$/.test(val) && val.length <= 10) {
                    handleInputChange(e);
                  }
                }}
              />
            </div>
            <FieldError id="phone-error" message={fieldErrors.phone} />
          </div>

          <div className={styles.field}>
            <input
              id="email"
              type="email"
              value={formData.email}
              className={`${styles.input} ${invalidFieldClass(Boolean(fieldErrors.email))}`}
              name="email"
              onChange={handleInputChange}
              placeholder="Email"
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
            <FieldError id="email-error" message={fieldErrors.email} />
          </div>

          <div className={`${styles.field} ${styles.fieldPassword}`}>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              className={`${styles.input} ${invalidFieldClass(Boolean(fieldErrors.password))}`}
              placeholder="Contraseña"
              name="password"
              onChange={handleInputChange}
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              aria-describedby={
                fieldErrors.password ? "password-error" : undefined
              }
            />
            <button
              type="button"
              className={styles.eye}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {!showPassword ? <Eye size={20} /> : <EyeClosed size={20} />}
            </button>
            <FieldError id="password-error" message={fieldErrors.password} />
          </div>

          <div className={`${styles.field} ${styles.fieldPassword}`}>
            <input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              value={formData.confirmPassword}
              className={`${styles.input} ${invalidFieldClass(Boolean(fieldErrors.confirmPassword))}`}
              placeholder="Confirmar contraseña"
              name="confirmPassword"
              onChange={handleInputChange}
              aria-invalid={Boolean(fieldErrors.confirmPassword) || undefined}
              aria-describedby={
                fieldErrors.confirmPassword
                  ? "confirmPassword-error"
                  : undefined
              }
            />
            <button
              type="button"
              className={styles.eye}
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={
                showConfirmPassword
                  ? "Ocultar confirmación"
                  : "Mostrar confirmación"
              }
            >
              {!showConfirmPassword ? (
                <Eye size={20} />
              ) : (
                <EyeClosed size={20} />
              )}
            </button>
            <FieldError
              id="confirmPassword-error"
              message={fieldErrors.confirmPassword}
            />
          </div>

          {typeStrength != "" ? (
            <div className={styles.containerStrength}>
              <span>Seguridad de contraseña</span>
              <PasswordStrengthBar strength={typeStrength} />
            </div>
          ) : null}

          <div className={styles.btnRegisterActions}>
            <button
              type="submit"
              disabled={loadingRegister}
              data-cy="register-submit"
            >
              <LoadingButtonContent loading={loadingRegister} spinnerSize={20}>
                Continuar
              </LoadingButtonContent>
            </button>
            <button
              type="button"
              className={styles.btnGoogle}
              onClick={handleRegisterGoogle}
              disabled={loadingRegisterGoogle}
              data-cy="register-google"
            >
              <LoadingButtonContent
                loading={loadingRegisterGoogle}
                spinnerSize={20}
              >
                <span className={styles.btnGoogleInner}>
                  <FcGoogle size={22} />
                  Continuar con Google
                </span>
              </LoadingButtonContent>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default Register;
