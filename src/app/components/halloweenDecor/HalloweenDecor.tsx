"use client";

import type { ReactNode } from "react";
import { useThemeMode } from "@/app/providers/ThemeProvider";
import {
  HwBat,
  HwCandy,
  HwGhost,
  HwMoon,
  HwPumpkin,
  HwSkull,
  HwSpider,
  HwWeb,
} from "./halloweenSvgs";
import styles from "./halloweenDecor.module.css";

type DecorItem = {
  key: string;
  className: string;
  node: ReactNode;
};

/**
 * Decoración Halloween premium (solo tema naranja).
 * Siluetas SVG + glow en carriles laterales; scrollea con la página.
 */
export default function HalloweenDecor() {
  const { theme } = useThemeMode();
  if (theme !== "orange") return null;

  const left: DecorItem[] = [
    {
      key: "L-web",
      className: `${styles.float} ${styles.web}`,
      node: <HwWeb size={52} className={styles.inkWeb} />,
    },
    {
      key: "L-pump",
      className: `${styles.float} ${styles.pumpkinLg}`,
      node: <HwPumpkin size={48} />,
    },
    {
      key: "L-ghost",
      className: `${styles.float} ${styles.ghost}`,
      node: <HwGhost size={36} />,
    },
    {
      key: "L-bat",
      className: `${styles.float} ${styles.bat}`,
      node: <HwBat size={42} />,
    },
    {
      key: "L-skull",
      className: `${styles.float} ${styles.skull}`,
      node: <HwSkull size={34} />,
    },
    {
      key: "L-spider",
      className: `${styles.float} ${styles.spider}`,
      node: <HwSpider size={30} />,
    },
    {
      key: "L-moon",
      className: `${styles.float} ${styles.moon}`,
      node: <HwMoon size={30} />,
    },
  ];

  const right: DecorItem[] = [
    {
      key: "R-web",
      className: `${styles.float} ${styles.web} ${styles.flip}`,
      node: <HwWeb size={52} className={styles.inkWeb} />,
    },
    {
      key: "R-pump",
      className: `${styles.float} ${styles.pumpkinMd}`,
      node: <HwPumpkin size={42} />,
    },
    {
      key: "R-bat",
      className: `${styles.float} ${styles.bat}`,
      node: <HwBat size={40} />,
    },
    {
      key: "R-ghost",
      className: `${styles.float} ${styles.ghost}`,
      node: <HwGhost size={34} />,
    },
    {
      key: "R-candy",
      className: `${styles.float} ${styles.candy}`,
      node: <HwCandy size={28} />,
    },
    {
      key: "R-spider",
      className: `${styles.float} ${styles.spider}`,
      node: <HwSpider size={28} />,
    },
    {
      key: "R-moon",
      className: `${styles.float} ${styles.moon}`,
      node: <HwMoon size={28} />,
    },
  ];

  return (
    <div className={styles.root} aria-hidden>
      <div className={styles.atmosphere} />
      <div className={styles.railLeft}>
        {left.map((item, i) => (
          <span
            key={item.key}
            className={item.className}
            style={{ animationDelay: `${(i % 7) * -0.55}s` }}
          >
            {item.node}
          </span>
        ))}
      </div>
      <div className={styles.railRight}>
        {right.map((item, i) => (
          <span
            key={item.key}
            className={item.className}
            style={{ animationDelay: `${(i % 7) * -0.7}s` }}
          >
            {item.node}
          </span>
        ))}
      </div>

      {/* Repetición en páginas largas */}
      <div className={styles.railLeft} style={{ top: "115vh" }}>
        <span className={`${styles.float} ${styles.pumpkinMd}`}>
          <HwPumpkin size={40} />
        </span>
        <span className={`${styles.float} ${styles.bat}`} style={{ marginTop: "16vh" }}>
          <HwBat size={38} />
        </span>
        <span className={`${styles.float} ${styles.web}`} style={{ marginTop: "16vh" }}>
          <HwWeb size={46} className={styles.inkWeb} />
        </span>
        <span className={`${styles.float} ${styles.ghost}`} style={{ marginTop: "16vh" }}>
          <HwGhost size={34} />
        </span>
      </div>
      <div className={styles.railRight} style={{ top: "115vh" }}>
        <span className={`${styles.float} ${styles.pumpkinLg}`}>
          <HwPumpkin size={46} />
        </span>
        <span className={`${styles.float} ${styles.skull}`} style={{ marginTop: "16vh" }}>
          <HwSkull size={32} />
        </span>
        <span
          className={`${styles.float} ${styles.web} ${styles.flip}`}
          style={{ marginTop: "14vh" }}
        >
          <HwWeb size={46} className={styles.inkWeb} />
        </span>
        <span className={`${styles.float} ${styles.candy}`} style={{ marginTop: "16vh" }}>
          <HwCandy size={28} />
        </span>
      </div>
      <div className={styles.railLeft} style={{ top: "230vh" }}>
        <span className={`${styles.float} ${styles.moon}`}>
          <HwMoon size={32} />
        </span>
        <span className={`${styles.float} ${styles.spider}`} style={{ marginTop: "18vh" }}>
          <HwSpider size={28} />
        </span>
        <span className={`${styles.float} ${styles.pumpkin}`} style={{ marginTop: "18vh" }}>
          <HwPumpkin size={36} />
        </span>
      </div>
      <div className={styles.railRight} style={{ top: "230vh" }}>
        <span className={`${styles.float} ${styles.bat}`}>
          <HwBat size={40} />
        </span>
        <span className={`${styles.float} ${styles.ghost}`} style={{ marginTop: "18vh" }}>
          <HwGhost size={32} />
        </span>
        <span className={`${styles.float} ${styles.pumpkinMd}`} style={{ marginTop: "18vh" }}>
          <HwPumpkin size={38} />
        </span>
      </div>
    </div>
  );
}
