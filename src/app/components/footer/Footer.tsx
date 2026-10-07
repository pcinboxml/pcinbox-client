"use client";

import type { ReactNode } from "react";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import {
  MdAccessTime,
  MdEmail,
  MdLocalShipping,
  MdLocationOn,
  MdOutlineCreditCard,
  MdOutlineInventory2,
  MdPeople,
  MdPhone,
  MdSecurity,
  MdSettings,
  MdShare,
  MdShoppingCart,
} from "react-icons/md";
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp, FaYoutube } from "react-icons/fa";
import "./footer.css";

const BRAND = "var(--app-brand)";

const SectionIcon = ({ children }: { children: ReactNode }) => (
  <span className="site-footer-icon-wrap" aria-hidden>
    {children}
  </span>
);

const Footer = () => {
  return (
    <section className="site-footer-section">
      <footer className="site-footer relative z-10 w-full max-w-5xl mx-auto">
        {/* Ubicación */}
        <div className="site-footer-block site-footer-block--full">
          <div className="site-footer-heading">
            <SectionIcon>
              <MdLocationOn size={22} color={BRAND} />
            </SectionIcon>
            <span className="site-footer-title">Ubicación</span>
          </div>
          <a
            href="https://maps.app.goo.gl/4egcn2hWZf4Whkyu9"
            target="_blank"
            rel="noopener noreferrer"
            className="site-footer-address"
          >
            Blvd. Juan Alonso de Torres Pte. No. 1917
            <br />
            Local 1, Colonia Unión Comunitaria de León
            <br />
            C.P. 37239, Ciudad de León, Guanajuato, México.
          </a>
        </div>

        {/* Horarios + Correo */}
        <div className="site-footer-row">
          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdAccessTime size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Horarios de atención</span>
            </div>
            <div className="site-footer-text site-footer-hours">
              <p>
                <strong>Lunes a Viernes:</strong>{" "}
                <span className="site-footer-hours-time">10:00&nbsp;am – 7:00&nbsp;pm</span>
              </p>
              <p>
                <strong>Sábado:</strong>{" "}
                <span className="site-footer-hours-time">10:00&nbsp;am – 3:00&nbsp;pm</span>
              </p>
              <p>
                <strong>Domingo:</strong> Cerrado
              </p>
            </div>
          </div>

          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdEmail size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Correo electrónico</span>
            </div>
            <a
              href="mailto:contacto@pcinbox.com.mx"
              className="site-footer-text site-footer-link"
            >
              contacto@pcinbox.com.mx
            </a>
          </div>
        </div>

        {/* Formas de pago + Envíos */}
        <div className="site-footer-row">
          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdOutlineCreditCard size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Formas de pago</span>
            </div>
            <div className="site-footer-pay-grid">
              <ImgWithFallback
                src="/spei.png"
                alt="SPEI"
                className="site-footer-pay-logo"
                loading="lazy"
              />
              <ImgWithFallback
                src="/mastercard.png"
                alt="Mastercard"
                className="site-footer-pay-logo"
                loading="lazy"
              />
              <ImgWithFallback
                src="/visa.png"
                alt="Visa"
                className="site-footer-pay-logo"
                loading="lazy"
              />
              <ImgWithFallback
                src="/bbva.png"
                alt="BBVA"
                className="site-footer-pay-logo"
                loading="lazy"
              />
              <ImgWithFallback
                src="/mercadopago.jpg"
                alt="Mercado Pago"
                className="site-footer-pay-logo site-footer-pay-logo--wide"
                loading="lazy"
              />
              <ImgWithFallback
                src="/openpay.png"
                alt="Openpay"
                className="site-footer-pay-logo site-footer-pay-logo--wide"
                loading="lazy"
              />
            </div>
          </div>

          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdLocalShipping size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Envíos</span>
            </div>
            <div className="site-footer-ship">
              <ImgWithFallback
                src="/estafeta.png"
                alt="Estafeta"
                className="site-footer-ship-logo"
              />
              <ImgWithFallback
                src="/paqueteexpress.png"
                alt="Paquete Express"
                className="site-footer-ship-logo"
              />
            </div>
            <div className="site-footer-ship-note">
              <MdOutlineInventory2 size={18} color={BRAND} aria-hidden />
              <p>
                <strong>Enviamos a todo México</strong>
                <br />
                Compra segura, recibe en la puerta de tu casa.
              </p>
            </div>
          </div>
        </div>

        {/* Contáctanos + Síguenos */}
        <div className="site-footer-row">
          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdPhone size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Contáctanos</span>
            </div>
            <div className="site-footer-contact-list">
              <a href="tel:+524773300437" className="site-footer-contact-item">
                <MdPhone size={16} color={BRAND} aria-hidden />
                <span className="site-footer-contact-text">
                  <span className="site-footer-label-full">Teléfono oficina: </span>
                  <span className="site-footer-label-short">Oficina: </span>
                  <span className="site-footer-phone">+52&nbsp;(477)&nbsp;330&nbsp;04&nbsp;37</span>
                </span>
              </a>
              <a
                href="https://wa.me/524775334127"
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-contact-item"
              >
                <FaWhatsapp size={16} color={BRAND} aria-hidden />
                <span className="site-footer-contact-text">
                  <span className="site-footer-label-full">Atención vía WhatsApp: </span>
                  <span className="site-footer-label-short">WA: </span>
                  <span className="site-footer-phone">+52&nbsp;(477)&nbsp;533&nbsp;41&nbsp;27</span>
                </span>
              </a>
            </div>
          </div>

          <div className="site-footer-block">
            <div className="site-footer-heading">
              <SectionIcon>
                <MdShare size={22} color={BRAND} />
              </SectionIcon>
              <span className="site-footer-title">Síguenos</span>
            </div>
            <div className="site-footer-social">
              <a
                target="_blank"
                rel="noopener noreferrer"
                href="https://www.facebook.com/pcinboxbajio?locale=es_LA"
                aria-label="Facebook"
                className="site-footer-social-btn"
              >
                <FaFacebookF size={16} />
              </a>
              <a
                href="https://www.youtube.com/@pcinboxmx"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="site-footer-social-btn"
              >
                <FaYoutube size={16} />
              </a>
              <a
                href="https://www.instagram.com/pcinbox_bajio/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="site-footer-social-btn"
              >
                <FaInstagram size={16} />
              </a>
              <a
                href="https://www.tiktok.com/@pcinbox"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                className="site-footer-social-btn"
              >
                <FaTiktok size={15} />
              </a>
            </div>
            <p className="site-footer-social-caption">
              Novedades, promociones y más
            </p>
          </div>
        </div>
      </footer>

      {/* Barra de valores */}
      <div className="site-footer-values">
        <div className="site-footer-values-inner">
          <div className="site-footer-value">
            <MdSecurity size={28} color={BRAND} aria-hidden />
            <p>
              Productos originales
              <br />
              y con garantía
            </p>
          </div>
          <div className="site-footer-value">
            <MdShoppingCart size={28} color={BRAND} aria-hidden />
            <p>
              Compra segura
              <br />
              en línea
            </p>
          </div>
          <div className="site-footer-value">
            <MdPeople size={28} color={BRAND} aria-hidden />
            <p>
              Asesoría
              <br />
              especializada
            </p>
          </div>
          <div className="site-footer-value">
            <MdSettings size={28} color={BRAND} aria-hidden />
            <p>
              Soporte antes y después
              <br />
              de tu compra
            </p>
          </div>
        </div>
      </div>

      <div className="site-footer-legal bg-[#BA2B3D] w-full">
        <div className="site-footer-legal-inner">
          <a href="/terminos_y_condiciones" target="_blank">
            Términos y condiciones de uso
          </a>
          <span aria-hidden>|</span>
          <a href="/servicio-tecnico" target="_blank">
            Términos y condiciones de servicio técnico
          </a>
          <span aria-hidden>|</span>
          <a href="/aviso_privacidad" target="_blank">
            Aviso de privacidad
          </a>
        </div>
      </div>
    </section>
  );
};

export default Footer;
