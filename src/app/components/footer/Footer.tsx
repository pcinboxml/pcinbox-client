"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { Rating } from "@mui/material";
import "./footer.css";

const Footer = () => {
  return (
    <section className="relative mt-16 md:mt-24 border" style={{ marginTop: "25px" }}>
      <div className="fondo-rojo w-[102%] absolute bottom-0 left-[-10px] right-[-5px] h-[180px] bg-[#BA2B3D]"></div>
      <footer className="border-t bg-white relative z-10 w-full max-w-7xl mx-auto px-4 md:px-8 xl:px-12 py-6 md:py-10">
        <div className="grid grid-cols-1 min-[400px]:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 md:gap-10">

          {/* Horarios */}
          <div className="flex flex-col gap-3 items-center lg:items-start text-center lg:text-left">
            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide">Horarios de atención</span>
            <div className="text-[#777777] text-[13px] flex flex-col gap-2">
              <p>Lunes a Viernes | 10am a 6pm</p>
              <p>Sábado | 10am a 2pm</p>
              <p>Domingo cerrado</p>
            </div>

            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide mt-6">Correo Electrónico</span>
            <p className="text-[#777777] text-[13px]">contacto@pcinbox.com.mx</p>
          </div>

          {/* Formas de Pago */}
          <div className="flex flex-col items-center text-center gap-4">
            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide">Formas de pago</span>
            <div className="grid grid-cols-2 gap-x-2 gap-y-4 w-full max-w-[160px] place-items-center">
              <ImgWithFallback src="/spei.png" className="w-[60px] h-auto object-contain filter grayscale" loading="lazy" />
              <ImgWithFallback src="/mastercard.png" className="w-[55px] h-auto object-contain filter grayscale" loading="lazy" />
              <ImgWithFallback src="/bbva.png" className="w-[60px] h-auto object-contain filter grayscale" loading="lazy" />
              <ImgWithFallback src="/visa.png" className="w-[60px] h-auto object-contain filter grayscale" loading="lazy" />
            </div>
            <div className="flex gap-2 items-center justify-center mt-2">
              <ImgWithFallback src="/mercadopago.jpg" alt="Mercado Pago" className="w-[90px] h-auto object-contain" loading="lazy" />
              <ImgWithFallback src="/openpay.png" className="w-[70px] h-auto object-contain" />
              <ImgWithFallback src="/compra_segura_blanco.jpg" className="w-[50px] h-auto object-contain" />
            </div>

            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide mt-4">Envíos</span>
            <div className="flex gap-3 mt-1 items-center justify-center">
              <ImgWithFallback src="/estafeta.png" className="w-[60px] h-[35px] object-contain filter grayscale" />
              <ImgWithFallback src="/paqueteexpress.png" className="w-[60px] h-[35px] object-contain filter grayscale" />
            </div>
          </div>

          {/* Siguenos */}
          <div className="flex flex-col items-center text-center gap-3">
            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide">Síguenos</span>

            <div className="flex flex-col items-center mt-2">
              <ImgWithFallback src="/google.jpg" alt="Google" className="h-[55px] w-auto object-contain mb-1" loading="lazy" />
              <span className="text-[#555555] font-extrabold text-[11px] uppercase mt-2 tracking-wide">Verified Reviews</span>
            </div>

            <a target="_blank" href="https://www.google.com/search?q=pcinbox" className="mt-1">
              <Rating
                name="read-only"
                defaultValue={5}
                max={5}
                readOnly
                size="small"
                sx={{ "& .MuiRating-iconFilled": { color: "#EDEC3B" } }}
              />
            </a>

            <div className="flex gap-4 mt-8 justify-center">
              <a target="_blank" href="https://www.facebook.com/pcinboxbajio?locale=es_LA" className="hover:opacity-75 transition-opacity">
                <ImgWithFallback src="/facebook.png" className="w-[28px] h-[28px] object-contain filter grayscale opacity-75 hover:opacity-100 hover:grayscale-0 transition-all duration-300" loading="lazy" />
              </a>
              <a href="https://www.youtube.com/@pcinboxmx" target="_blank" className="hover:opacity-75 transition-opacity">
                <ImgWithFallback src="/youtube.png" className="w-[28px] h-[28px] object-contain filter grayscale opacity-75 hover:opacity-100 hover:grayscale-0 transition-all duration-300" loading="lazy" />
              </a>
              <a href="https://www.instagram.com/pcinbox_bajio/" target="_blank" className="hover:opacity-75 transition-opacity">
                <ImgWithFallback src="/instagram.png" className="w-[28px] h-[28px] object-contain filter grayscale opacity-75 hover:opacity-100 hover:grayscale-0 transition-all duration-300" loading="lazy" />
              </a>
              <a href="https://www.tiktok.com/@pcinbox" target="_blank" className="hover:opacity-75 transition-opacity">
                <ImgWithFallback src="/tiktok.png" className="w-[28px] h-[28px] object-contain filter grayscale opacity-75 hover:opacity-100 hover:grayscale-0 transition-all duration-300" loading="lazy" />
              </a>
            </div>
          </div>

          {/* Ubicacion & Contacto */}
          <div className="flex flex-col gap-3 items-center lg:items-start text-center lg:text-left">
            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide">Ubicación</span>
            <a
              href="https://maps.app.goo.gl/4egcn2hWZf4Whkyu9"
              target="_blank"
              style={{
                textDecoration: "none",
                color: "#777777"
              }}
              className="text-[#777777] text-[13px] leading-relaxed hover:underline transition-colors mt-2"
            >
              Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México
            </a>

            <span className="text-[#555555] font-extrabold uppercase text-[13px] tracking-wide mt-6">Contacto</span>
            <div className="text-[#777777] text-[13px] flex flex-col gap-2 mt-2">
              <p>Teléfono oficina: +52 (477) 330 04 37</p>
              <p>Atención Vía Whatsapp: +52 (477) 533 41 27</p>
            </div>
          </div>
        </div>
      </footer>
      <div className="bg-[#BA2B3D] w-full px-4 py-2 flex justify-center sm:justify-start absolute bottom-0 z-20">
        <div className="flex gap-2 items-center text-center sm:text-left">
          <a
            href="/terminos_y_condiciones"
            target="_blank"
            className="text-[13px] text-white hover:underline whitespace-nowrap"
          >
            Términos y condiciones de uso
          </a>
          <span className="text-white text-[13px] opacity-70">|</span>
          <a
            href="/aviso_privacidad"
            target="_blank"
            className="text-[13px] text-white hover:underline whitespace-nowrap"
          >
            Aviso de privacidad
          </a>
        </div>
      </div>
    </section>
  );
};

export default Footer;
