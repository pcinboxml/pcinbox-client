import { isTestEnvironment, publicEnv } from "@/app/config/env";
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
          <span className={styles.labelStrong}>Ambiente de prueba</span>
         
        </p>
        <span className={styles.badge}>{envLabel}</span>
      </div>
    </div>
  );
}
