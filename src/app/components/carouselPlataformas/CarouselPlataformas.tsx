"use client";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import styles from "./carousel_plataformas.module.css";

type Props = {
  images: string[];
};

export default function CarouselPlataforma() {
  const LOOP_IMAGES = [
    "/plataformas/battlenet.png",
    "/plataformas/epic.png",
    "/plataformas/gog.png",
    "/plataformas/origin.png",
    "/plataformas/riot.png",
    "/plataformas/rockstar.png",
    "/plataformas/steam.png",
    "/plataformas/ubisoft.png",
  ];

  const LOOP_IMAGES2 = [...LOOP_IMAGES, ...LOOP_IMAGES];

  return (
    <div className={styles.wrapper}>
      <div className={styles.track}>
        {LOOP_IMAGES2.map((src, i) => (
          <div className={styles.slide} key={i}>
            <ImageWithFallback
              src={src}
              alt={`img-${i}`}
              width={100}
              height={100}
              className={styles.image}
              loading="lazy"
              sizes="(max-width: 639px) 48px, (max-width: 1023px) 64px, 100px"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
