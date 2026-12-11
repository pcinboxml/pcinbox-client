"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import "./navbar.css";
import {
  MdArrowDropDown,
  MdClose,
  MdList,
  MdFavorite,
  MdLaptop,
  MdBuild,
  MdHistory,
} from "react-icons/md";
import useNavbar from "./useNavbar";
import useService from "@/app/services/useService";
import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { Alert } from "@mui/material";
import useLogin from "@/app/services/useLogin";
import {
  FieldError,
  invalidFieldClass,
} from "@/app/utils/formFieldValidation";
import { FcGoogle } from "react-icons/fc";
import { Cart, ModalCart } from "../cart/Cart";
import { useTheContext } from "@/app/services/globalContext";
import useResolvedProfilePhotoUrl from "@/app/hooks/useResolvedProfilePhotoUrl";
import useCart from "../cart/useCart";
import usePerfil from "@/app/perfil/usePerfil";
import { withPreservedOrder } from "@/app/utils/preserveOrder";
import { formatBadgeCount } from "@/app/utils/badgeCount";
import SubMenuProductos from "../subMenuProductos/SubMenuProductos";
import SearchProduct from "../searchProduct/SearchProduct";
import useStorage from "@/app/services/useStorage";
import { signOut, useSession } from "next-auth/react";
import { cyAttr, useCyReady } from "@/app/hooks/useDataCy";
import {
  clearAuthSession,
  getAuthProfile,
  getAuthUserId,
  isAuthGoogle,
  isGoogleAuthPending,
} from "@/app/utils/authStorage";
import {
  completeGoogleHandoff,
  hydrateAuthFromCookie,
} from "@/app/utils/hydrateAuthFromCookie";
import { getAccountNavLinks, ACCOUNT_PREFETCH_PATHS } from "@/app/utils/accountNavLinks";
import { AccountNavIcon } from "@/app/utils/accountNavIcons";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { usePrefetchRoute } from "@/app/hooks/usePrefetchRoute";
import HalloweenAccent from "../halloweenDecor/HalloweenAccent";
import HalloweenNavTrim from "../halloweenDecor/HalloweenNavTrim";

const Navbar = () => {
  const cyReady = useCyReady();
  const {
    navRefResponsive,
    navRef,
    showProductsMenu,
    onMouseEnterSubmenu,
    onMouseLeaveSubMenu,
    handleToggleNav,
    handleDOM,
    handleDetectedScroll,
    handleClickTopScroll,
    onMouseEnterProducts,
    onMouseLeaveProducts,
    setNavRefResponsive,
    openSubmenu,
    setOpenSubmenu,
    setIsLoginLocked,
  } = useNavbar();

  const { onRouterLink, formatCurrency, Logout, isTokenExpired } = useService();
  const { dataCartStorege } = useStorage();
  const {
    messageError,
    showAlert,
    formData,
    loadingLogin,
    loadingLoginGoogle,
    closeAlert,
    onSubmit,
    setFormData,
    onLoginGoogle,
    fieldErrors,
  } = useLogin();

  const {
    dataCart,
    setDataCart,
    setHasToken,
    hasToken,
    dataFavorites,
    totalFavorites,
    socketPagos,
    dataCategories,
  } = useTheContext();
  const profilePhotoUrl = useResolvedProfilePhotoUrl();
  usePrefetchRoute(hasToken ? [...ACCOUNT_PREFETCH_PATHS] : []);
  const [totalItems, setTotalItems] = useState<number>(0);
  const accountNavItems = useMemo(
    () =>
      getAccountNavLinks({ isGoogle: Boolean(hasToken) && isAuthGoogle() }).map(
        (link) => ({ path: link.path, name: link.label }),
      ),
    [hasToken],
  );
  const {
    onMouseEnterCart,
    onMouseLeaveCart,
    showDivCart,
    closeCartNow,
    cartOpenMode,
    cancelCloseCart,
    toggleCart,
  } = useCart();
  const { totalPrice } = useService();
  const { data: session, status } = useSession();
  const { getPhotoUser } = usePerfil();
  const [isFocusedSearch, setIsFocusedSearch] = useState<boolean>(false);
  const { handleWriteStorageDataCart } = useStorage();
  // Evita mismatch SSR/cliente: hasToken se resuelve en useEffect (localStorage).
  const [authMenuReady, setAuthMenuReady] = useState(false);
  useEffect(() => {
    setAuthMenuReady(true);
  }, []);
  const showReservasNav = authMenuReady && hasToken === true;
  // Hasta que el servidor confirme la sesión (hasToken === null) no se muestran
  // opciones de invitado ni de cuenta: evita el parpadeo en recarga/navegación.
  const authResolving = !authMenuReady || hasToken === null;
  const showRegisterNav = authMenuReady && hasToken === false;

  useEffect(() => {
    document.addEventListener("mousedown", handleDOM);
    document.addEventListener("scroll", handleDetectedScroll);
    return () => {
      document.removeEventListener("mousedown", handleDOM);
      document.removeEventListener("scroll", handleDetectedScroll);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (status === "loading") return;

      // Google: handoff same-origin (JWT solo en servidor NextAuth) → cookie API.
      const needsGoogleHandoff =
        status === "authenticated" &&
        Boolean(session) &&
        (isGoogleAuthPending() ||
          (Boolean((session as any)?.idUser) && !getAuthUserId()));

      if (needsGoogleHandoff) {
        const ok = await completeGoogleHandoff();
        if (ok) {
          try {
            await signOut({ redirect: false });
          } catch {
            // ignore
          }
          setHasToken(true);
          return;
        }
        if (isGoogleAuthPending()) {
          if (!cancelled) {
            clearAuthSession();
            setHasToken(false);
          }
          return;
        }
      }

      // Email / F5: cookie → accessToken en memoria.
      const ok = await hydrateAuthFromCookie();
      if (ok || !cancelled) setHasToken(ok);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [session, status, setHasToken]);

  useEffect(() => {
    if (hasToken) {
      getPhotoUser();
    }
  }, [hasToken]);

  // useEffect(() => {
  //   if (dataCart.length === 0 && dataCartStorege.length > 0) {
  //     setDataCart(dataCartStorege);
  //   }
  // }, []);

  useEffect(() => {
    // Siempre prioriza dataCart sobre dataCartStorege
    const items = dataCart;

    const total = items
      .filter((item) => Number(item.stock) !== 0)
      .reduce((acc, item) => acc + Number(item.quantity), 0);

    setTotalItems(total);

    // Sincroniza el storage con el estado global
    // handleWriteStorageDataCart(dataCart);
  }, [dataCart, dataCartStorege]);

  // En tu componente Navbar.tsx

  return (
    <header className="main-header" ref={navRef}>
      <HalloweenNavTrim variant="desktop" />
      <div className="flex justify-between px-5 py-1 bg-[var(--app-brand)] text-[var(--app-brand-ink)] relative z-[2]">
        <span className="font-bold">¡Bienvenido a PCINBOX!</span>
        <span style={{ fontStyle: "italic" }}>
          Tenemos lo más destacado en Gaming!
        </span>
      </div>
      <div className="container-header container flex w-full justify-center p-2 items-center">
        <div className="logo" onClick={() => onRouterLink("/principal")}>
          <ImgWithFallback src="/logo.png" loading="lazy" />
        </div>
        <div className="search">
          {isFocusedSearch ? (
            <div
              className="global-search-focus-overlay"
              onClick={() => {
                setIsFocusedSearch(false);
                if (document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
              }}
              aria-hidden
            />
          ) : null}

          <SearchProduct setIsFocusedSearch={setIsFocusedSearch} />
        </div>
          <div className="container-car container-car-first">
          <div className="icon-car relative cursor-pointer">
            <div
              data-cy="nav-cart-trigger"
              onMouseEnter={onMouseEnterCart}
              onClick={toggleCart}
              role="button"
              aria-label="Abrir carrito"
            >
              <Cart />
            </div>

            <ModalCart
              showDivCart={showDivCart}
              onMouseLeaveCart={onMouseLeaveCart}
              closeCartNow={closeCartNow}
              cartOpenMode={cartOpenMode}
              cancelCloseCart={cancelCloseCart}
            />

            {totalItems > 0 && (
              <span
                className="absolute badge badge-car"
                style={{ background: "var(--app-brand)" }}
              >
                {totalItems > 9 ? (
                  <>
                    9<sup style={{ fontSize: "10px", marginLeft: "1px" }}>+</sup>
                  </>
                ) : (
                  totalItems
                )}
              </span>
            )}
          </div>

          <div className="container-cash">
            <b style={{ color: "var(--app-brand)" }}>{formatCurrency(totalPrice)}</b>
          </div>
        </div>
      </div>
      <div className="navbar-secondary-row">
        <div className="navbar-secondary-inner">
          <div className="navbar-secondary-actions">
            <div
              className="container-products"
              onMouseEnter={onMouseEnterProducts}
              onMouseLeave={onMouseLeaveProducts}
            >
              <button
                className="btn-products navbar-action-btn"
              >
                Productos
              </button>
              <SubMenuProductos forceVisible={false} />
            </div>
            <div className="navbar-promo-actions">
              <button
                className="navbar-action-btn bg-[var(--app-brand)] rounded text-[var(--app-brand-ink,#fff)] font-bold flex items-center gap-1.5 whitespace-nowrap"
                onClick={() => {
                  let findIdCategory = dataCategories.find(
                    (category) => category.name === "LAPTOPS",
                  );
                  if (findIdCategory) {
                    onRouterLink(
                      withPreservedOrder(`/result-search-category?categoryId=${findIdCategory?.idCategorie}`),
                    );
                  }
                }}
              >
                <span className="navbar-promo-btn-text--long">Gama de Laptops 2026</span>
                <span className="navbar-promo-btn-text--short">Gama Laptops</span>
                <MdLaptop size={18} />
              </button>
              <button
                className="navbar-action-btn box-border rounded text-[var(--app-brand)] border-2 border-[var(--app-brand)] bg-white dark:bg-zinc-900 font-bold flex items-center gap-1.5 whitespace-nowrap"
                onClick={() => onRouterLink("/reservas/mantenimiento")}
              >
                <span className="navbar-promo-btn-text--long">Reservar mantenimiento</span>
                <span className="navbar-promo-btn-text--short">Reservar</span>
                <MdBuild size={18} />
              </button>
            </div>
          </div>

          <div className="container-submenu navbar-secondary-right">
            <div className="submenu">
              <ul>
                <li
                  className="relative"
                  onMouseEnter={() => onMouseEnterSubmenu("1")}
                  onMouseLeave={() => {
                    const activeEl = document.activeElement;
                    if (
                      activeEl &&
                      activeEl.tagName === "INPUT" &&
                      activeEl.closest(".formLogin")
                    ) {
                      // Do not close on hover-out if the user is focused on the input 
                      // (e.g. they are moving mouse to autofill dropdown)
                      return;
                    }
                    onMouseLeaveSubMenu("1");
                  }}
                >
                  <a href="#" {...cyAttr(cyReady, "nav-account-toggle")}>
                    {authResolving ? (
                      <span style={{ visibility: "hidden" }} aria-hidden="true">
                        Mi cuenta
                      </span>
                    ) : hasToken === true ? (
                      "Mi cuenta"
                    ) : (
                      "Ingresar"
                    )}
                    <MdArrowDropDown size={22} className="nav-icon-muted" />
                  </a>

                  <div
                    id="1"
                    style={{ display: openSubmenu === "1" ? "block" : "none" }}
                    className="absolute bg-white dark:bg-zinc-900 container-sub-menu shadow"
                  >
                    <button
                      onClick={() => {
                        setOpenSubmenu(null);
                        setIsLoginLocked(false);
                      }}
                      className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 transition-colors"
                      aria-label="Cerrar"
                    >
                      <MdClose size={24} />
                    </button>
                    <div className="list-options-cuenta cursor-default pt-4">
                      {authResolving ? (
                        <div className="w-[200px] p-4 text-center text-sm opacity-70">
                          Verificando sesión...
                        </div>
                      ) : hasToken !== true ? (
                        <>
                          <form
                            className="formLogin"
                            {...cyAttr(cyReady, "login-form")}
                            onSubmit={onSubmit}
                          >
                            <div className="form-group">
                              <label htmlFor="navbar-email">Email</label>
                              <input
                                id="navbar-email"
                                {...cyAttr(cyReady, "login-email")}
                                type="email"
                                placeholder="Email"
                                value={formData.email}
                                disabled={loadingLogin || loadingLoginGoogle}
                                onFocus={() => setIsLoginLocked(true)}
                                onChange={(
                                  event: ChangeEvent<HTMLInputElement>,
                                ) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    email: event.target.value,
                                  }))
                                }
                                className={invalidFieldClass(
                                  Boolean(fieldErrors.email),
                                )}
                                aria-invalid={
                                  Boolean(fieldErrors.email) || undefined
                                }
                                aria-describedby={
                                  fieldErrors.email
                                    ? "navbar-email-error"
                                    : undefined
                                }
                              />
                              <FieldError
                                id="navbar-email-error"
                                message={fieldErrors.email}
                              />
                            </div>

                            <div className="form-group">
                              <label htmlFor="navbar-password">Contraseña</label>
                              <input
                                id="navbar-password"
                                {...cyAttr(cyReady, "login-password")}
                                type="password"
                                placeholder="Contraseña"
                                value={formData.password}
                                disabled={loadingLogin || loadingLoginGoogle}
                                onFocus={() => setIsLoginLocked(true)}
                                onChange={(
                                  event: ChangeEvent<HTMLInputElement>,
                                ) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    password: event.target.value,
                                  }))
                                }
                                className={invalidFieldClass(
                                  Boolean(fieldErrors.password),
                                )}
                                aria-invalid={
                                  Boolean(fieldErrors.password) || undefined
                                }
                                aria-describedby={
                                  fieldErrors.password
                                    ? "navbar-password-error"
                                    : undefined
                                }
                              />
                              <FieldError
                                id="navbar-password-error"
                                message={fieldErrors.password}
                              />
                            </div>

                            {showAlert ? (
                              <Alert
                                color="error"
                                icon
                                className="mb-1 mt-1"
                                action={
                                  <button
                                    onClick={(e) => [
                                      e.preventDefault(),
                                      closeAlert(),
                                    ]}
                                  >
                                    <MdClose />
                                  </button>
                                }
                              >
                                <span>{messageError}</span>
                              </Alert>
                            ) : null}

                            <div className="formLogin-divider" />
                            <a
                              href="/forgotpassword"
                              className="formLogin-forgot"
                              {...cyAttr(cyReady, "login-forgot-password")}
                            >
                              Olvidé mi contraseña
                            </a>

                            <div className="group-btn">
                              <button
                                type="submit"
                                className="btn-login-primary"
                                {...cyAttr(cyReady, "login-submit")}
                                disabled={loadingLogin || loadingLoginGoogle}
                              >
                                <LoadingButtonContent loading={loadingLogin} spinnerSize={20}>
                                  Iniciar Sesión
                                </LoadingButtonContent>
                              </button>
                              <button
                                type="button"
                                className="btn-login-secondary"
                                {...cyAttr(cyReady, "login-register")}
                                disabled={loadingLogin || loadingLoginGoogle}
                                onClick={() => onRouterLink("/register")}
                              >
                                Registrarse
                              </button>
                            </div>

                            <div className="formLogin-or">
                              <span className="formLogin-or-line" />
                              <span className="formLogin-or-text">o</span>
                              <span className="formLogin-or-line" />
                            </div>

                            <button
                              type="button"
                              className="btn-login-google"
                              disabled={loadingLogin || loadingLoginGoogle}
                              onClick={() => {
                                onLoginGoogle();
                              }}
                            >
                              <LoadingButtonContent
                                loading={loadingLoginGoogle}
                                spinnerSize={20}
                              >
                                <span className="inline-flex items-center justify-center gap-2">
                                  <FcGoogle size={22} />
                                  Iniciar Sesion con Google
                                </span>
                              </LoadingButtonContent>
                            </button>
                          </form>
                        </>
                      ) : (
                        <div className="container-mi-cuenta">
                          <div className="containerImageUser">
                            <ImgWithFallback
                              src={profilePhotoUrl}
                              alt="Foto de perfil"
                              fallbackSrc="/user.jpeg"
                            />
                            <div className="user-meta">
                              <span className="user-meta-label">Cuenta</span>
                              <span
                                className="user-name"
                                title={getAuthProfile().name || "Usuario"}
                              >
                                {getAuthProfile().name || "Usuario"}
                              </span>
                              {getAuthProfile().lastname ? (
                                <span
                                  className="user-lastname"
                                  title={getAuthProfile().lastname || ""}
                                >
                                  {getAuthProfile().lastname}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="menu-cuenta-col">
                            <ul className="menu-cuenta-links">
                              {accountNavItems.map((item) => (
                                <li key={item.path}>
                                  <a
                                    role="button"
                                    className="menu-cuenta-link"
                                    onClick={() => onRouterLink(item.path)}
                                  >
                                    <AccountNavIcon path={item.path} />
                                    <span>{item.name}</span>
                                  </a>
                                </li>
                              ))}
                            </ul>

                            <button className="btn-logout" onClick={Logout}>
                              Cerrar Sesión
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
                <li
                  className="relative"
                  onMouseEnter={() => onMouseEnterSubmenu("2")}
                  onMouseLeave={() => onMouseLeaveSubMenu("2")}
                >
                  <a href="#">
                    Favoritos ({formatBadgeCount(totalFavorites)})
                    <MdArrowDropDown size={22} className="nav-icon-muted" />
                  </a>

                  <div
                    id="2"
                    className="absolute w-auto  bg-white dark:bg-zinc-900 p-1 cursor-default shadow-2xl rounded"
                    style={{
                      top: "100%",
                      zIndex: "60",
                      display: openSubmenu === "2" ? "block" : "none",
                    }}
                  >
                    {dataFavorites && dataFavorites.length > 0 ? (
                      <div className="grid grid-cols-[1fr_1fr] w-[450px] border">
                        <div className="p-3 flex flex-col">
                          <span
                            className="text-[var(--app-brand)] text-center"
                            style={{ fontSize: "18px", fontWeight: "bold" }}
                          >
                            Mis favoritos
                          </span>
                          <a
                            className="text-[#606060] text-sm text-center underline decoration-[#a67845] decoration-[3px]"
                            style={{
                              fontSize: "10px",
                              color: "var(--app-text)",
                              borderBottom: "3px solid #a67845",
                            }}
                          >
                            {formatBadgeCount(totalFavorites)} Articulos
                            (predeterminada)
                          </a>
                        </div>

                        <div
                          className="flex flex-col justify-center items-center"
                          style={{
                            boxShadow:
                              "inset 10px 0px 20px -10px rgba(0, 0, 0, 0.3)",
                          }}
                        >
                          <div className="w-full flex justify-center flex-wrap mb-3 mt-3">
                            {dataFavorites &&
                              dataFavorites.length > 0 &&
                              dataFavorites.slice(0, 3).map((item, index) => {
                                return (
                                  <ImgWithFallback
                                    key={index}
                                    src={
                                      item.image_url?.[0] ||
                                      "/imagen-no-encontrada.png"
                                    }
                                    width={50}
                                    height={50}
                                    style={{ objectFit: "contain" }}
                                    loading="lazy"
                                  />
                                );
                              })}
                          </div>
                          <div className="w-full flex justify-center mb-2">
                            <button
                              className="border px-4 py-1 bg-white dark:bg-zinc-900"
                              onClick={() => onRouterLink("/favorites")}
                            >
                              Ver lista
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="w-[200px] flex justify-center items-center p-2"
                        style={{ borderRadius: "10px" }}
                      >
                        <span
                          className="text-[var(--app-brand)]"
                          style={{
                            fontSize: "15px",
                            fontWeight: "600",
                            textAlign: "center",
                            display: "flex",
                            width: "100%",
                          }}
                        >
                          {authResolving
                            ? "Verificando sesión..."
                            : hasToken
                            ? "No tienes productos favoritos"
                            : "Inicia sesión para ver tus favoritos"}
                          <MdFavorite
                            size={20}
                            color="var(--app-brand)"
                            className="mx-2"
                          />
                        </span>
                      </div>
                    )}
                  </div>
                </li>
                {showReservasNav && (
                  <li
                    className="relative"
                    onMouseEnter={() => onMouseEnterSubmenu("3")}
                    onMouseLeave={() => onMouseLeaveSubMenu("3")}
                  >
                    <a href="#">
                      Reservas
                      <MdArrowDropDown size={22} className="nav-icon-muted" />
                    </a>
                    <div
                      id="3"
                      className="absolute w-auto bg-white dark:bg-zinc-900 cursor-default shadow-2xl rounded"
                      style={{
                        top: "100%",
                        zIndex: "60",
                        display: openSubmenu === "3" ? "block" : "none",
                        left: "-20px",
                        padding: "8px",
                      }}
                    >
                      <ul className="menu-reservas-links">
                        <li>
                          <a
                            role="button"
                            className="menu-reservas-link"
                            onClick={() => onRouterLink("/reservas/mantenimiento")}
                          >
                            <MdBuild size={18} color="var(--app-brand)" aria-hidden />
                            <span>Mantenimiento de PC/Laptops</span>
                          </a>
                        </li>
                        <li>
                          <a
                            role="button"
                            className="menu-reservas-link"
                            onClick={() => onRouterLink("/reservas/historial")}
                          >
                            <MdHistory size={18} color="var(--app-brand)" aria-hidden />
                            <span>Historial de reservas</span>
                          </a>
                        </li>
                      </ul>
                    </div>
                  </li>
                )}
                {showRegisterNav ? (
                  <li>
                    <a
                      role="button"
                      className="navbar-register-link"
                      href="/register"
                      onClick={(e) => {
                        e.preventDefault();
                        onRouterLink("/register");
                      }}
                    >
                      <span className="navbar-register-text--long">¿Eres nuevo? ¡Registrate!</span>
                      <span className="navbar-register-text--short">¡Registrate!</span>
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
            {/* // ) : null} */}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
