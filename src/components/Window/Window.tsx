import Image from "next/image";
import type { ComponentPropsWithoutRef, HTMLAttributes } from "react";
import styles from "./Window.module.scss";

type Props = Omit<ComponentPropsWithoutRef<"section">, "title"> & {
  title: string;
  icon?: string;
  /** Inactive windows get the pale XP title bar. */
  active?: boolean;
  maximized?: boolean;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose: () => void;
  /** Extra handlers on the title bar (dragging, double-click to maximize). */
  titleBarProps?: HTMLAttributes<HTMLElement>;
};

/** Windows XP Luna window frame: title bar with caption buttons + body. */
export default function Window({
  title,
  icon,
  active = true,
  maximized = false,
  onMinimize,
  onMaximize,
  onClose,
  titleBarProps,
  className,
  children,
  ...rest
}: Props) {
  const classes = [styles.window, !active && styles.inactive, maximized && styles.maximized, className]
    .filter(Boolean)
    .join(" ");

  return (
    <section role="dialog" aria-label={title} {...rest} className={classes}>
      <header {...titleBarProps} className={styles.titleBar}>
        {icon && <Image className={styles.titleIcon} src={icon} alt="" width={16} height={16} />}
        <h2 className={styles.title}>{title}</h2>
        <div className={styles.controls}>
          {onMinimize && (
            <button type="button" className={`${styles.control} ${styles.minimize}`} aria-label="Minimize" onClick={onMinimize} />
          )}
          {onMaximize && (
            <button
              type="button"
              className={`${styles.control} ${maximized ? styles.restore : styles.maximize}`}
              aria-label={maximized ? "Restore" : "Maximize"}
              onClick={onMaximize}
            />
          )}
          <button type="button" className={`${styles.control} ${styles.close}`} aria-label="Close" onClick={onClose} />
        </div>
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
