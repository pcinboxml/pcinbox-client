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
    <section
      className={`border flex ${styles.section}`}
      style={{
        marginBottom: "80px",
      }}
    >
      <div className={`w-[50%] ${styles.containerImg}`}>
        <ImgWithFallback
          className={styles.img}
          src="/pc_gamer.jpeg"
          alt=""
          loading="lazy"
        />
      </div>

      <div className={`w-[50%] ${styles.containerForm}`}>
        <div className={styles.theHead}>
          <span>PCinbox tu mejor opción para empezar a armar tu PC Gamer.</span>
          <br />
          <p>
            contamos con los mejores dispositivos para tu equipo, personaliza a
            tu gusto <span>¡Crea tu cuenta!</span> Te enviaremos un código a tu
            correo para verificarlo.
          </p>
        </div>
        <form className="w-[80%]" onSubmit={handleSubmit}>
          <div className="input-group mb-3">
            <input
              id="name"
              type="text"
              placeholder="Nombre(s):"
              name="name"
              value={formData.name}
              className={`w-[100%] border p-1 ${invalidFieldClass(Boolean(fieldErrors.name))}`}
              onChange={handleInputChange}
              aria-invalid={Boolean(fieldErrors.name) || undefined}
              aria-describedby={fieldErrors.name ? "name-error" : undefined}
            />
            <FieldError id="name-error" message={fieldErrors.name} />
          </div>

          <div className="input-group mb-3">
            <input
              id="lastname"
              type="text"
              name="lastname"
              value={formData.lastname}
              placeholder="Apellidos:"
              className={`w-[100%] border p-1 ${invalidFieldClass(Boolean(fieldErrors.lastname))}`}
              onChange={handleInputChange}
              aria-invalid={Boolean(fieldErrors.lastname) || undefined}
              aria-describedby={
                fieldErrors.lastname ? "lastname-error" : undefined
              }
            />
            <FieldError id="lastname-error" message={fieldErrors.lastname} />
          </div>

          <div className="input-group mb-3 flex items-stretch">
            <select
              name="lada"
              value={formData.lada}
              onChange={handleInputChange}
              className={`border bg-gray-50 dark:bg-zinc-900 outline-none ${styles.ladaSelect}`}
              style={{ width: "90px" }}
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
              placeholder="Teléfono (10 dígitos):"
              className={`w-full border p-1 flex-1 outline-none ${styles.phoneInput} ${invalidFieldClass(Boolean(fieldErrors.phone))}`}
              aria-invalid={Boolean(fieldErrors.phone) || undefined}
              aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
              onChange={(e) => {
                const val = e.target.value;
                // Permitir solo números y máximo 10 caracteres
                if (/^\d*$/.test(val) && val.length <= 10) {
                  handleInputChange(e);
                }
              }}
            />
          </div>
          <FieldError id="phone-error" message={fieldErrors.phone} />

          <div className="input-group mb-3">
            <input
              id="email"
              type="email"
              value={formData.email}
              className={`w-[100%] border p-1 ${invalidFieldClass(Boolean(fieldErrors.email))}`}
              name="email"
              onChange={handleInputChange}
              placeholder="Ingresa tu email:"
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
            <FieldError id="email-error" message={fieldErrors.email} />
          </div>

          <div className="input-group mb-3 relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              className={`w-[100%] border ${invalidFieldClass(Boolean(fieldErrors.password))}`}
              placeholder="Crea tu contraseña:"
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
            >
              {!showPassword ? <Eye size={21} /> : <EyeClosed size={21} />}
            </button>
            <FieldError id="password-error" message={fieldErrors.password} />
          </div>

          <div className="input-group mb-3">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              value={formData.confirmPassword}
              className={`w-[100%] border p-1 ${invalidFieldClass(Boolean(fieldErrors.confirmPassword))}`}
              placeholder="Confirma tu contraseña:"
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
            >
              {!showConfirmPassword ? (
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

          {typeStrength != "" ? (
            <div className={styles.containerStrength}>
              <span>Seguridad de contraseña</span>
              <PasswordStrengthBar strength={typeStrength} />
            </div>
          ) : null}

          <div
            className={`${styles.btnRegisterActions} flex flex-col items-center justify-center mt-3`}
          >
            <button type="submit" disabled={loadingRegister} data-cy="register-submit">
              <LoadingButtonContent loading={loadingRegister} spinnerSize={20}>
                Continuar
              </LoadingButtonContent>
            </button>
            <button
              type="button"
              className="border"
              onClick={handleRegisterGoogle}
              disabled={loadingRegisterGoogle}
              data-cy="register-google"
            >
              <LoadingButtonContent loading={loadingRegisterGoogle} spinnerSize={20}>
                <span className="inline-flex items-center justify-center gap-2">
                  <FcGoogle size={22} />
                  Iniciar Sesión con Google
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
