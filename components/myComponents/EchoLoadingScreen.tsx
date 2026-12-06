import Logo from "@/components/myComponents/Logo";
import styles from "./EchoLoadingScreen.module.css";

export default function EchoLoadingScreen({
  isExiting = false,
}: {
  isExiting?: boolean;
}) {
  return (
    <div
      className={`${styles.screen}${isExiting ? ` ${styles.exiting}` : ""}`}
      role="status"
      aria-label="Loading Echo"
    >
      <div className={styles.loading}>
        <div className={styles.brand}>
          <Logo myClassName="!flex text-4xl font-semibold rounded-[20px]" animationDuration={0.12} />
        </div>

        <span className={styles.caption} aria-hidden="true">
          Getting your space ready
        </span>

        <span className={styles.track} aria-hidden="true">
          <span className={styles.progress} />
        </span>
      </div>
    </div>
  );
}
