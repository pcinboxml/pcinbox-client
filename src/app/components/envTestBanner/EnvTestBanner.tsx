import { isTestEnvironment, publicEnv } from "@/app/config/env";
import HalloweenAccent from "@/app/components/halloweenDecor/HalloweenAccent";
import styles from "./envTestBanner.module.css";

type EnvTestBannerProps = {
  className?: string;
};

/**
 * Cinta superior solo cuando NEXT_PUBLIC_NODE_ENV es local o qa.
 * En prod no renderiza. Sin sticky (no agranda el navbar al scrollear).
 */
export default function EnvTestBanner({ className = "" }: EnvTestBannerProps) {
  if (!isTestEnvironment) return null;

  const envLabel = publicEnv.nodeEnvLabel.toUpperCase();

  return (
    <div
      className={`${styles.banner} ${className}`.trim()}
      role="status"
      aria-live="polite"
      data-env={publicEnv.nodeEnvLabel}
    >
      <div className={styles.inner}>
        <span className={styles.pulse} aria-hidden />
        <p className={styles.label}>
          <HalloweenAccent seed="env-banner" size="md" />
          <span className={styles.labelStrong}>Ambiente de prueba</span>
        </p>
        <span className={styles.badge}>{envLabel}</span>
      </div>
    </div>
  );
}
