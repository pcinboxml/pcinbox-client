"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import "./../navbar/navbar.css";
import "./navbarResponsive.css";
import { withPreservedOrder } from "@/app/utils/preserveOrder";
import { formatBadgeCount } from "@/app/utils/badgeCount";
import {
  MdArrowDropDown,
  MdClose,
  MdList,
  MdFavorite,
  MdMenu,
  MdSearch,
  MdShoppingCart,
  MdPerson,
  MdHome,
  MdChevronRight,
  MdLaptop,
  MdMemory,
  MdBuild,
  MdHistory,
} from "react-icons/md";
import useNavbar from "./../navbar/useNavbar";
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
import useCart from "../cart/useCart";
import usePerfil from "@/app/perfil/usePerfil";
import SubMenuProductos from "../subMenuProductos/SubMenuProductos";
import SearchProduct from "../searchProduct/SearchProduct";
import useStorage from "@/app/services/useStorage";
import { useSession } from "next-auth/react";
import useResolvedProfilePhotoUrl from "@/app/hooks/useResolvedProfilePhotoUrl";
import { cyAttr, useCyReady } from "@/app/hooks/useDataCy";
import { clearAuthSession, isAuthGoogle } from "@/app/utils/authStorage";
import { getAccountNavLinks, ACCOUNT_PREFETCH_PATHS } from "@/app/utils/accountNavLinks";
import { AccountNavIcon } from "@/app/utils/accountNavIcons";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { usePrefetchRoute } from "@/app/hooks/usePrefetchRoute";
import ThemeToggle from "../themeToggle/ThemeToggle";
import BrandLogo from "../brandLogo/BrandLogo";
import HalloweenAccent from "../halloweenDecor/HalloweenAccent";
import HalloweenNavTrim from "../halloweenDecor/HalloweenNavTrim";

const NavbarResponsive = () => {
  const cyReady = useCyReady();
  const {
    openSubmenu,
    setOpenSubmenu,
    setIsLoginLocked,
    navRef,
    showProductsMenu,
    onMouseEnterSubmenu,
    onMouseLeaveSubMenu,
    handleToggleNav,
    handleDOM,
    handleDetectedScroll,
    onMouseEnterProducts,
    onMouseLeaveProducts,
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
    dataCategories,
    totalFavorites,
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
  // const { totalPrice } = useService();
  const { data: session, status } = useSession();
  const { getPhotoUser } = usePerfil();
  const [isFocusedSearch, setIsFocusedSearch] = useState<boolean>(false);

  // Mobile state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileView, setMobileView] = useState<
    "main" | "login" | "account" | "products" | "search"
  >("main");
  const [searchOpen, setSearchOpen] = useState(false);
  // Evita mismatch SSR/cliente: hasToken se resuelve en useEffect (localStorage).
  const [authMenuReady, setAuthMenuReady] = useState(false);
  useEffect(() => {
    setAuthMenuReady(true);
  }, []);
  const showReservasNav = authMenuReady && hasToken === true;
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
    const authGoogle = localStorage.getItem("authGoogle");
    if (session && status === "authenticated" && authGoogle === "true") {
      const token = (session as any)?.token;
      const idUser = (session as any)?.idUser;
      const isValidToken = (session as any)?.isValidToken;
      const totalFavoritesSession = (session as any)?.totalFavorites;
      console.log(totalFavoritesSession);

      if (token && token !== "undefined" && token !== "null" && token != null) {
        localStorage.setItem("token", token);
        localStorage.setItem("email", session.user?.email!);
        localStorage.setItem("name", session.user?.name!);
        localStorage.setItem("idUser", idUser);
        localStorage.setItem("lastname", "");
        if (isValidToken?.idUser) {
          const now = Math.floor(Date.now() / 1000);
          if (isValidToken?.exp < now) {
            clearAuthSession();
            setHasToken(false);
          } else {
            setHasToken(true);
          }
        }
      }
    } else if (authGoogle === "true" && status === "unauthenticated") {
      // Google sin sesión NextAuth: limpiar solo token inválido.
      // Si no hay token, no tocar authGoogle (puede ser login en curso).
      const storedToken = localStorage.getItem("token");
      if (storedToken && isTokenExpired(storedToken)) {
        clearAuthSession();
        setHasToken(false);
      } else if (storedToken) {
        setHasToken(true);
      } else {
        setHasToken(false);
      }
    } else if (authGoogle !== "true") {
      // Login email (authGoogle=false) o sesión legacy sin flag.
      const storedToken = localStorage.getItem("token");
      if (storedToken) {
        if (isTokenExpired(storedToken)) {
          clearAuthSession();
          setHasToken(false);
        } else {
          setHasToken(true);
        }
      } else {
        setHasToken(false);
      }
    }
  }, [session, status]);

  useEffect(() => {
    if (hasToken) getPhotoUser();
  }, [hasToken]);

  useEffect(() => {
    const total = dataCart
      .filter((item) => Number(item.stock) !== 0)
      .reduce((acc, item) => acc + Number(item.quantity), 0);
    setTotalItems(total);
  }, [dataCart, dataCartStorege]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setMobileView("main");
  };

  const goToLaptopsCategory = () => {
    const findIdCategory = dataCategories.find(
      (category) => category.name === "LAPTOPS",
    );
    if (findIdCategory) {
      onRouterLink(
        withPreservedOrder(`/result-search-category?categoryId=${findIdCategory?.idCategorie}`),
      );
      closeMobileMenu();
    }
  };

  const goToReservasMantenimiento = () => {
    onRouterLink("/reservas/mantenimiento");
    closeMobileMenu();
  };

  const goToArmaTuPc = () => {
    onRouterLink("/arma-tu-pc-gamer");
    closeMobileMenu();
  };

  const totalPrice = useMemo(() => {
    const total = dataCart
      ? dataCart
        .filter((itemF) => itemF.stock != 0)
        .map((item) => Number(item.price) * item.quantity)
        .reduce((sum, current) => sum + current, 0)
      : 0;

    return Math.round((total + Number.EPSILON) * 100) / 100;
  }, [dataCart, dataCartStorege]);

  const dismissSearchFocus = () => {
    setIsFocusedSearch(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <>
      {isFocusedSearch ? (
        <div
          className="global-search-focus-overlay"
          onClick={dismissSearchFocus}
          aria-hidden
        />
      ) : null}

      {/* ======================== DESKTOP NAVBAR (original behavior) ======================== */}
      <header className="main-header desktop-only" ref={navRef}>
        <HalloweenNavTrim variant="desktop" />
        <div className="flex justify-between px-5 py-1 bg-[var(--app-brand)] text-[var(--app-brand-ink)] relative z-[2]">
          <span className="font-bold">¡Bienvenido a PCINBOX!</span>
          <span style={{ fontStyle: "italic" }}>
            Tenemos lo más destacado en Gaming!
          </span>
        </div>
        <div className="container-header container flex w-full justify-center p-2 items-center">
          <div className="logo" onClick={() => onRouterLink("/principal")}>
            <BrandLogo loading="lazy" />
          </div>
          <div className="search">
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
              <b className="cart-total-price">{formatCurrency(totalPrice)}</b>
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
              onClick={goToLaptopsCategory}
            >
              <span className="navbar-promo-btn-text--long">Gama de Laptops 2026</span>
              <span className="navbar-promo-btn-text--short">Gama Laptops</span>
              <MdLaptop size={18} />
            </button>
            <button
              className="navbar-action-btn box-border rounded text-[var(--app-brand)] border-2 border-[var(--app-brand)] bg-[var(--app-surface)] font-bold flex items-center gap-1.5 whitespace-nowrap"
              onClick={goToReservasMantenimiento}
            >
              <span className="navbar-promo-btn-text--long">Reservar mantenimiento</span>
              <span className="navbar-promo-btn-text--short">Reservar</span>
              <MdBuild size={18} />
            </button>
          </div>
          </div>
          <div className="container-submenu navbar-secondary-right">
            <ThemeToggle className="navbar-theme-toggle" />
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
                      return;
                    }
                    onMouseLeaveSubMenu("1");
                  }}
                >
                  <a href="#" {...cyAttr(cyReady, "nav-account-toggle")}>
                    {hasToken === true ? "Mi cuenta" : "Ingresar"}
                    <MdArrowDropDown size={22} className="nav-icon-muted" />
                  </a>
                  <div
                    id="1"
                    style={{
                      display: openSubmenu === "1" ? "block" : "none",
                    }}
                    className="absolute container-sub-menu shadow"
                  >
                    <button
                      onClick={() => {
                        setOpenSubmenu(null);
                        setIsLoginLocked(false);
                      }}
                      className="absolute top-2 right-2 text-[var(--app-text-muted)] hover:text-[var(--app-text)] transition-colors"
                      aria-label="Cerrar"
                    >
                      <MdClose size={24} />
                    </button>
                    <div className="list-options-cuenta cursor-default pt-4">
                      {hasToken !== true ? (
                        <form
                          className="formLogin"
                          {...cyAttr(cyReady, "login-form")}
                          onSubmit={onSubmit}
                        >
                          <div className="form-group">
                            <label htmlFor="navbar-email-mobile">Email</label>
                            <input
                              id="navbar-email-mobile"
                              {...cyAttr(cyReady, "login-email")}
                              type="email"
                              placeholder="Email"
                              value={formData.email}
                              disabled={loadingLogin || loadingLoginGoogle}
                              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  email: e.target.value,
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
                                  ? "navbar-email-mobile-error"
                                  : undefined
                              }
                            />
                            <FieldError
                              id="navbar-email-mobile-error"
                              message={fieldErrors.email}
                            />
                          </div>
                          <div className="form-group">
                            <label htmlFor="navbar-password-mobile">Contraseña</label>
                            <input
                              id="navbar-password-mobile"
                              {...cyAttr(cyReady, "login-password")}
                              type="password"
                              placeholder="Contraseña"
                              value={formData.password}
                              disabled={loadingLogin || loadingLoginGoogle}
                              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  password: e.target.value,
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
                                  ? "navbar-password-mobile-error"
                                  : undefined
                              }
                            />
                            <FieldError
                              id="navbar-password-mobile-error"
                              message={fieldErrors.password}
                            />
                          </div>

                          {showAlert && (
                            <Alert
                              color="error"
                              icon
                              className="mb-1 mt-1"
                              action={
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    closeAlert();
                                  }}
                                >
                                  <MdClose />
                                </button>
                              }
                            >
                              <span>{messageError}</span>
                            </Alert>
                          )}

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
                      ) : (
                        <div className="container-mi-cuenta">
                          <div className="containerImageUser">
                            <ImgWithFallback
                              alt="Foto de perfil"
                              src={profilePhotoUrl}
                            />
                            <span className="user-name">
                              {`${localStorage.getItem("name") || ""} ${localStorage.getItem("lastname") || ""}`}
                            </span>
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
                              <li>
                                <a
                                  role="button"
                                  className="menu-cuenta-link"
                                  onClick={() => onRouterLink("/arma-tu-pc-gamer")}
                                >
                                  <MdMemory size={18} color="var(--app-brand)" aria-hidden />
                                  <span>Arma tu PC</span>
                                </a>
                              </li>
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
                    className="absolute w-auto app-dropdown-panel p-1 cursor-default shadow-2xl rounded"
                    // style={{ top: "100%", zIndex: "60", display: "none" }}
                    style={{
                      display: openSubmenu === "2" ? "block" : "none",
                      zIndex: "60",
                      top: "100%",
                    }}
                  >
                    {(totalFavorites ?? 0) > 0 ? (
                      <div className="grid grid-cols-[1fr_1fr] w-[450px] border">
                        <div className="p-3 flex flex-col">
                          <span
                            className="text-[var(--app-brand)] text-center"
                            style={{ fontSize: "18px", fontWeight: "bold" }}
                          >
                            Mis favoritos
                          </span>
                          <a
                            className="text-sm text-center"
                            style={{
                              fontSize: "10px",
                              color: "var(--app-text)",
                              borderBottom: "3px solid #a67845",
                            }}
                          >
                            {formatBadgeCount(totalFavorites)} Articulos (predeterminada)
                          </a>
                        </div>
                        <div
                          className="flex flex-col justify-center items-center"
                          style={{
                            boxShadow:
                              "inset 10px 0px 20px -10px rgba(0,0,0,0.3)",
                          }}
                        >
                          {/* <div className="w-full flex justify-center flex-wrap mb-3 mt-3">
                            {dataFavorites.slice(0, 3).map((item, index) => (
                              <ImgWithFallback
                                key={index}
                                src={item.image_url[0]}
                                width={50}
                                height={50}
                                style={{ objectFit: "contain" }}
                                loading="lazy"
                              />
                            ))}
                          </div> */}
                          <div className="w-full flex justify-center mb-2">
                            <button
                              className="border border-[var(--app-border)] px-4 py-1 bg-[var(--app-surface)] text-[var(--app-text)]"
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
                          {hasToken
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
                      className="absolute w-auto app-dropdown-panel cursor-default shadow-2xl rounded"
                      style={{
                        display: openSubmenu === "3" ? "block" : "none",
                        zIndex: "60",
                        top: "100%",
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
                {showRegisterNav && (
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
                      ¿Eres nuevo? ¡Registrate!
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
          </div>
        </div>
      </header>

      {/* ======================== MOBILE / TABLET NAVBAR ======================== */}
      <header className="mobile-navbar">
        <HalloweenNavTrim variant="mobile" />
        {/* Top bar */}
        <div className="mobile-topbar relative z-[2]">
          <div className="mobile-topbar-inner">
            <span>¡Bienvenido a PCINBOX!</span>
            <span style={{ fontStyle: "italic" }}>Gaming</span>
          </div>
        </div>

        {/* Main bar */}
        <div className="mobile-mainbar relative z-[2]">
          <button
            className="mobile-hamburger"
            onClick={() => {
              setMobileMenuOpen(true);
              setMobileView("main");
            }}
          >
            <MdMenu size={26} className="nav-icon" />
          </button>

          <div
            className="mobile-logo"
            onClick={() => onRouterLink("/principal")}
          >
            <BrandLogo size="mobile" loading="lazy" />
          </div>

          <div className="mobile-actions">
            <button
              className="mobile-action-btn"
              onClick={() => setSearchOpen(!searchOpen)}
            >
              <MdSearch size={24} className="nav-icon" />
            </button>
            <button
              className="mobile-action-btn relative"
              onClick={() => onRouterLink("/ordenes")}
            >
              <MdShoppingCart size={24} className="nav-icon" />
              {totalItems > 0 && (
                <span className="mobile-cart-badge">{totalItems}</span>
              )}
            </button>
          </div>
        </div>

        {/* Search bar (expandable) */}
        {searchOpen && (
          <div className="mobile-search-bar">
            <SearchProduct setIsFocusedSearch={setIsFocusedSearch} />
            <button
              className="mobile-search-close"
              onClick={() => {
                setSearchOpen(false);
                dismissSearchFocus();
              }}
            >
              <MdClose size={22} />
            </button>
          </div>
        )}
      </header>

      {/* ======================== MOBILE SIDE DRAWER ======================== */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-overlay" onClick={closeMobileMenu}>
          <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header */}
            <div className="drawer-header relative overflow-hidden">
              <HalloweenNavTrim variant="drawer" />
              <div className="relative z-[2] flex w-full items-center justify-between gap-3">
                <BrandLogo size="drawer" alt="PCINBOX" />
                <button
                  type="button"
                  className="drawer-close"
                  onClick={closeMobileMenu}
                  aria-label="Cerrar menú"
                >
                  <MdClose size={22} />
                </button>
              </div>
            </div>

            {/* ---- MAIN VIEW ---- */}
            {mobileView === "main" && (
              <div className="drawer-content">
                {hasToken && (
                  <div className="drawer-user-card">
                    <ImgWithFallback
                      src={profilePhotoUrl}
                      alt="perfil"
                      className="drawer-user-avatar"
                    />
                    <div>
                      <p className="drawer-user-name">
                        {`${localStorage.getItem("name") || ""} ${localStorage.getItem("lastname") || ""}`.trim()}
                      </p>
                      <p className="drawer-user-email">
                        {localStorage.getItem("email") || ""}
                      </p>
                    </div>
                  </div>
                )}

                <nav className="drawer-nav">
                  <div className="drawer-theme-row">
                    <ThemeToggle variant="row" />
                  </div>

                  <button
                    className="drawer-nav-item"
                    onClick={() => {
                      onRouterLink("/principal");
                      closeMobileMenu();
                    }}
                  >
                    <MdHome size={20} color="var(--app-brand)" />
                    <span>Inicio</span>
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button>

                  <button
                    className="drawer-nav-item"
                    onClick={goToArmaTuPc}
                  >
                    <MdMemory size={20} color="var(--app-brand)" />
                    <span>Arma tu PC</span>
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button>

                  <button
                    className="drawer-nav-item"
                    onClick={() => setMobileView("products")}
                  >
                    <MdList size={20} color="var(--app-brand)" />
                    <span>Productos</span>
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button>

                  <button
                    className="drawer-nav-item"
                    onClick={() => {
                      onRouterLink("/favorites");
                      closeMobileMenu();
                    }}
                  >
                    <MdFavorite size={20} color="var(--app-brand)" />
                    <span>Favoritos</span>
                    <span className="drawer-badge">{formatBadgeCount(totalFavorites)}</span>
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button>

                  {hasToken && (
                    <>
                      <button
                        className="drawer-nav-item"
                        onClick={() => {
                          onRouterLink("/reservas/mantenimiento");
                          closeMobileMenu();
                        }}
                      >
                        <MdBuild size={20} color="var(--app-brand)" />
                        <span>Mantenimiento de PC/Laptops</span>
                        <MdChevronRight
                          size={18}
                          color="#ccc"
                          className="ml-auto"
                        />
                      </button>
                      <button
                        className="drawer-nav-item"
                        onClick={() => {
                          onRouterLink("/reservas/historial");
                          closeMobileMenu();
                        }}
                      >
                        <MdHistory size={20} color="var(--app-brand)" />
                        <span>Historial de reservas</span>
                        <MdChevronRight
                          size={18}
                          color="#ccc"
                          className="ml-auto"
                        />
                      </button>
                    </>
                  )}

                  {/* <button
                    className="drawer-nav-item"
                    onClick={() => {
                      onRouterLink("/ordenes");
                      closeMobileMenu();
                    }}
                  >
                    <MdShoppingCart size={20} color="var(--app-brand)" />
                    <span>Carrito</span>
                    {totalItems > 0 && (
                      <span className="drawer-badge">{totalItems}</span>
                    )}
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button> */}

                  <button
                    className="drawer-nav-item"
                    onClick={() =>
                      setMobileView(hasToken ? "account" : "login")
                    }
                  >
                    <MdPerson size={20} color="var(--app-brand)" />
                    <span>{hasToken ? "Mi cuenta" : "Ingresar"}</span>
                    <MdChevronRight
                      size={18}
                      color="#ccc"
                      className="ml-auto"
                    />
                  </button>

                  <div className="drawer-promo-actions">
                  <button
                    className="drawer-promo-btn drawer-promo-btn--primary"
                    onClick={goToLaptopsCategory}
                  >
                    Gama de Laptops 2026 <MdLaptop size={26} />
                  </button>
                  <button
                    className="drawer-promo-btn drawer-promo-btn--outline box-border"
                    onClick={goToReservasMantenimiento}
                  >
                    Reservar mantenimiento <MdBuild size={26} />
                  </button>
                  </div>
                </nav>

                {!hasToken && (
                  <div className="drawer-register-cta">
                    <p className="drawer-register-cta__title">
                      <HalloweenAccent seed="drawer-register-title" size="md" />
                      ¿Eres nuevo?
                    </p>
                    <p className="drawer-register-cta__sub">
                      Crea tu cuenta y empieza a comprar
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onRouterLink("/register");
                        closeMobileMenu();
                      }}
                      className="drawer-register-btn"
                    >
                      <HalloweenAccent seed="drawer-register-btn" />
                      Regístrate aquí
                    </button>
                  </div>
                )}

                {hasToken && (
                  <button
                    className="drawer-logout-btn"
                    onClick={() => {
                      Logout();
                      closeMobileMenu();
                    }}
                  >
                    Cerrar Sesión
                  </button>
                )}
              </div>
            )}

            {/* ---- PRODUCTS VIEW ---- */}
            {mobileView === "products" && (
              <div className="drawer-content">
                <button
                  className="drawer-back-btn"
                  onClick={() => setMobileView("main")}
                >
                  ← Atrás
                </button>
                <h3 className="drawer-section-title">Productos</h3>
                <SubMenuProductos
                  forceVisible={true}
                  styles={{
                    position: "relative",
                    zIndex: 1,
                    boxShadow: "none",
                    width: "100%",
                  }}
                />
              </div>
            )}

            {/* ---- LOGIN VIEW ---- */}
            {mobileView === "login" && (
              <div className="drawer-content">
                <button
                  className="drawer-back-btn"
                  onClick={() => setMobileView("main")}
                >
                  ← Atrás
                </button>
                <h3 className="drawer-section-title">Iniciar Sesión</h3>
                <form
                  className="drawer-login-form"
                  onSubmit={(e) => {
                    onSubmit(e);
                  }}
                >
                  <div className="drawer-form-group">
                    <label htmlFor="drawer-login-email">Email</label>
                    <input
                      id="drawer-login-email"
                      type="email"
                      placeholder="tucorreo@ejemplo.com"
                      className={`drawer-input ${invalidFieldClass(Boolean(fieldErrors.email))}`}
                      value={formData.email}
                      disabled={loadingLogin || loadingLoginGoogle}
                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        setFormData((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      aria-invalid={Boolean(fieldErrors.email) || undefined}
                      aria-describedby={
                        fieldErrors.email
                          ? "drawer-login-email-error"
                          : undefined
                      }
                    />
                    <FieldError
                      id="drawer-login-email-error"
                      message={fieldErrors.email}
                    />
                  </div>
                  <div className="drawer-form-group">
                    <label htmlFor="drawer-login-password">Contraseña</label>
                    <input
                      id="drawer-login-password"
                      type="password"
                      placeholder="••••••••"
                      className={`drawer-input ${invalidFieldClass(Boolean(fieldErrors.password))}`}
                      value={formData.password}
                      disabled={loadingLogin || loadingLoginGoogle}
                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        setFormData((prev) => ({
                          ...prev,
                          password: e.target.value,
                        }))
                      }
                      aria-invalid={Boolean(fieldErrors.password) || undefined}
                      aria-describedby={
                        fieldErrors.password
                          ? "drawer-login-password-error"
                          : undefined
                      }
                    />
                    <FieldError
                      id="drawer-login-password-error"
                      message={fieldErrors.password}
                    />
                  </div>

                  {showAlert && (
                    <Alert
                      color="error"
                      icon
                      className="mb-2"
                      action={
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            closeAlert();
                          }}
                        >
                          <MdClose />
                        </button>
                      }
                    >
                      <span>{messageError}</span>
                    </Alert>
                  )}

                  <a href="/forgotpassword" className="drawer-forgot-link">
                    Olvidé mi contraseña
                  </a>

                  <button
                    type="submit"
                    className="drawer-submit-btn"
                    disabled={loadingLogin || loadingLoginGoogle}
                  >
                    <LoadingButtonContent loading={loadingLogin} spinnerSize={20}>
                      Iniciar Sesión
                    </LoadingButtonContent>
                  </button>

                  <div className="drawer-divider">
                    <span>o</span>
                  </div>

                  <button
                    type="button"
                    className="drawer-google-btn"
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
                        <FcGoogle size={22} /> Iniciar con Google
                      </span>
                    </LoadingButtonContent>
                  </button>

                  <button
                    type="button"
                    className="drawer-register-secondary"
                    disabled={loadingLogin || loadingLoginGoogle}
                    onClick={() => {
                      onRouterLink("/register");
                      closeMobileMenu();
                    }}
                  >
                    Crear una cuenta nueva
                  </button>
                </form>
              </div>
            )}

            {/* ---- ACCOUNT VIEW ---- */}
            {mobileView === "account" && (
              <div className="drawer-content">
                <button
                  className="drawer-back-btn"
                  onClick={() => setMobileView("main")}
                >
                  ← Atrás
                </button>
                <h3 className="drawer-section-title">Mi Cuenta</h3>
                <nav className="drawer-nav">
                  {accountNavItems.map((item) => (
                    <button
                      key={item.path}
                      className="drawer-nav-item"
                      onClick={() => {
                        onRouterLink(item.path);
                        closeMobileMenu();
                      }}
                    >
                      <AccountNavIcon path={item.path} size={20} />
                      <span>{item.name}</span>
                      <MdChevronRight
                        size={18}
                        color="#ccc"
                        className="ml-auto"
                      />
                    </button>
                  ))}
                </nav>
                <button
                  className="drawer-logout-btn mt-4"
                  onClick={() => {
                    Logout();
                    closeMobileMenu();
                  }}
                >
                  Cerrar Sesión
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default NavbarResponsive;
