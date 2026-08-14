"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { Rating } from "@mui/material";
import "./footer.css";

const Footer = () => {
  return (
    <section className="site-footer-section relative border">
      <div className="fondo-rojo site-footer-red-band absolute bottom-0 left-[-10px] right-[-5px] bg-[#BA2B3D]" />

      <footer className="site-footer border-t bg-white relative z-10 w-full max-w-7xl mx-auto">
        <div className="site-footer-grid">
          {/* Horarios + correo */}
          <div className="site-footer-col site-footer-col-start">
            <span className="site-footer-title">Horarios de atención</span>
            <div className="site-footer-text">
              <p>Lunes a Viernes | 10am a 6pm</p>
              <p>Sábado | 10am a 2pm</p>
              <p>Domingo cerrado</p>
            </div>

            <span className="site-footer-title site-footer-title-spaced">
              Correo Electrónico
            </span>
            <p className="site-footer-text">contacto@pcinbox.com.mx</p>
          </div>

          {/* Formas de pago + envíos */}
          <div className="site-footer-col site-footer-col-center">
            <span className="site-footer-title">Formas de pago</span>
            <div className="site-footer-pay-grid">
              <ImgWithFallback
                src="/spei.png"
                className="site-footer-pay-logo filter grayscale"
                loading="lazy"
              />
              <ImgWithFallback
                src="/mastercard.png"
                className="site-footer-pay-logo filter grayscale"
                loading="lazy"
              />
              <ImgWithFallback
                src="/bbva.png"
                className="site-footer-pay-logo filter grayscale"
                loading="lazy"
              />
              <ImgWithFallback
                src="/visa.png"
                className="site-footer-pay-logo filter grayscale"
                loading="lazy"
              />
            </div>
            <div className="site-footer-pay-extra">
              <ImgWithFallback
                src="/mercadopago.jpg"
                alt="Mercado Pago"
                className="site-footer-mp"
                loading="lazy"
              />
              <ImgWithFallback
                src="/openpay.png"
                className="site-footer-openpay"
              />
              <ImgWithFallback
                src="/compra_segura_blanco.jpg"
                className="site-footer-secure"
              />
            </div>

            <span className="site-footer-title site-footer-title-spaced">
              Envíos
            </span>
            <div className="site-footer-ship">
              <ImgWithFallback
                src="/estafeta.png"
                className="site-footer-ship-logo filter grayscale"
              />
              <ImgWithFallback
                src="/paqueteexpress.png"
                className="site-footer-ship-logo filter grayscale"
              />
            </div>
          </div>

          {/* Síguenos */}
          <div className="site-footer-col site-footer-col-center">
            <span className="site-footer-title">Síguenos</span>

            <div className="site-footer-reviews">
              <ImgWithFallback
                src="/google.jpg"
                alt="Google"
                className="site-footer-google"
                loading="lazy"
              />
              <span className="site-footer-verified">Verified Reviews</span>
            </div>

            <a
              target="_blank"
              href="https://www.google.com/search?q=pcinbox"
              className="site-footer-rating"
            >
              <Rating
                name="read-only"
                defaultValue={5}
                max={5}
                readOnly
                size="small"
                sx={{ "& .MuiRating-iconFilled": { color: "#EDEC3B" } }}
              />
            </a>

            <div className="site-footer-social">
              <a
                target="_blank"
                href="https://www.facebook.com/pcinboxbajio?locale=es_LA"
              >
                <ImgWithFallback
                  src="/facebook.png"
                  className="site-footer-social-icon filter grayscale"
                  loading="lazy"
                />
              </a>
              <a href="https://www.youtube.com/@pcinboxmx" target="_blank">
                <ImgWithFallback
                  src="/youtube.png"
                  className="site-footer-social-icon filter grayscale"
                  loading="lazy"
                />
              </a>
              <a
                href="https://www.instagram.com/pcinbox_bajio/"
                target="_blank"
              >
                <ImgWithFallback
                  src="/instagram.png"
                  className="site-footer-social-icon filter grayscale"
                  loading="lazy"
                />
              </a>
              <a href="https://www.tiktok.com/@pcinbox" target="_blank">
                <ImgWithFallback
                  src="/tiktok.png"
                  className="site-footer-social-icon filter grayscale"
                  loading="lazy"
                />
              </a>
            </div>
          </div>

          {/* Ubicación & Contacto */}
          <div className="site-footer-col site-footer-col-start">
            <span className="site-footer-title">Ubicación</span>
            <a
              href="https://maps.app.goo.gl/4egcn2hWZf4Whkyu9"
              target="_blank"
              className="site-footer-address"
            >
              Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión
              Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México
            </a>

            <span className="site-footer-title site-footer-title-spaced">
              Contacto
            </span>
            <div className="site-footer-text">
              <p>Teléfono oficina: +52 (477) 330 04 37</p>
              <p>Atención Vía Whatsapp: +52 (477) 533 41 27</p>
            </div>
          </div>
        </div>
      </footer>

      <div className="site-footer-legal bg-[#BA2B3D] w-full absolute bottom-0 z-20">
        <div className="site-footer-legal-inner">
          <a href="/terminos_y_condiciones" target="_blank">
            Términos y condiciones de uso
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
