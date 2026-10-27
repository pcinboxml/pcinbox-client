"use client";

import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import "./principal.css";
import Carousel from "../components/carousel/Carousel";
import { useTheContext } from "../services/globalContext";
import { useEffect, useState } from "react";
import GoogleReviewsCarousel from "../components/GoogleReviewsCarousel/GoogleReviewsCarousel";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import useService from "../services/useService";
import { getPrincipalBannerUrls } from "@/app/lib/imageKit";

const PrincipalComponent = () => {
  const { socketServer } = useTheContext();
  const [banners, setBanners] = useState<string[]>(getPrincipalBannerUrls);
  const { onRouterLink } = useService();

  useEffect(() => {
    if (!socketServer.current) {
      return;
    }

    socketServer.current.on(
      "updateBanners",
      (data: { id: string; slot: any; url: string }[]) => {
        setBanners((prev) => {
          const updated = [...prev];

          data.forEach(({ slot, url }) => {
            const index = slot - 1;
            if (updated[index] !== undefined) {
              updated[index] = url;
            }
          });

          return updated;
        });
      },
    );
  }, [socketServer.current]);

  return (
    <section className="mb-4 -mt-[50px] lg:mt-0">
      <div className="content-main">
        <div className="list-products">
          <ImgWithFallback src="/banner0.png" className="banner0" loading="lazy" />
          <ImgWithFallback src="/banner1.png" className="banner1" loading="lazy" />
          <ImgWithFallback src="/banner2.png" className="banner2" loading="lazy" />
        </div>

        <div className="content-index relative">
          <div
            className="arma-tu-pc-banner group relative cursor-pointer"
            role="link"
            tabIndex={0}
            aria-label="Arma tu PC Gamer"
            onClick={() => onRouterLink("/arma-tu-pc-gamer")}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onRouterLink("/arma-tu-pc-gamer");
              }
            }}
          >
            <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-lg" />
            <img
              src="/arma-tu-pc-gamer.gif"
              alt="Arma tu PC Gamer"
            />
          </div>
          <div className="container-carousel">
            <Carousel banners={banners} />
            <br />
          </div>

          <div className="w-full flex flex-col md:flex-row justify-center items-center my-8">
            <div
              onClick={() => onRouterLink("/pc-gamer")}
              className="group relative cursor-pointer overflow-hidden shadow-md transition-all duration-300 hover:shadow-xl hover:scale-[1.03] active:scale-[0.98] w-full md:w-1/2"
            >
              <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-xl" />
              <ImageWithFallback
                src={"/dual_products_banners/boton_pc_gamer.png"}
                alt="Boton PC Gamer"
                width={850}
                height={335}
                loading="lazy"
                style={{
                  width: "100%",
                  height: "auto",
                  objectFit: "contain",
                  borderRadius: "5px",
                  display: "block"
                }}
              />
            </div>

            <div
              onClick={() => onRouterLink("/workstation")}
              className="group relative cursor-pointer overflow-hidden shadow-md transition-all duration-300 hover:shadow-xl hover:scale-[1.03] active:scale-[0.98] w-full md:w-1/2"
            >
              <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-xl" />
              <ImageWithFallback
                src={"/dual_products_banners/boton_ws.png"}
                alt="Boton WS"
                width={850}
                height={334}
                loading="lazy"
                style={{
                  width: "100%",
                  height: "auto",
                  objectFit: "contain",
                  borderRadius: "5px",
                  display: "block"
                }}
              />
            </div>
          </div>

          <GoogleReviewsCarousel />

          <div style={{ marginTop: "48px" }}>
            <iframe
              src="https://www.google.com/maps?q=pcinbox+León+Guanajuato&output=embed"
              className="footer-map w-full h-[400px]"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Ubicación PcInbox"
              style={{ borderRadius: "5px" }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default PrincipalComponent;
