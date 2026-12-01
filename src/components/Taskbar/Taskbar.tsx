import Image from "next/image";
import Clock from "@/components/Clock/Clock";
import { toggleFullscreen, useFullscreen } from "@/lib/fullscreen";
import { usePreferences } from "@/lib/preferences";
import type { AppWindowState } from "@/lib/windows";
import type { AppConfig } from "@/types/app";
import styles from "./Taskbar.module.scss";

type Props = {
  startOpen: boolean;
  onToggleStart: () => void;
  /** Favorite apps, shown as one-click shortcuts next to the Start button. */
  quickLaunchApps: AppConfig[];
  onLaunch: (app: AppConfig) => void;
  /** Open app windows, one button each. */
  windows: readonly AppWindowState[];
  activeWindowId: string | null;
  onTaskClick: (id: string) => void;
};

export default function Taskbar({
  startOpen,
  onToggleStart,
  quickLaunchApps,
  onLaunch,
  windows,
  activeWindowId,
  onTaskClick,
}: Props) {
  const { taskbar } = usePreferences();
  const fullscreen = useFullscreen();

  return (
    <footer className={styles.taskbar}>
      <button
        type="button"
        data-start-button
        className={startOpen ? `${styles.start} ${styles.startPressed}` : styles.start}
        aria-expanded={startOpen}
        aria-haspopup="menu"
        title="Click here to begin"
        onClick={onToggleStart}
      >
        <Image src="/ui/start-flag.png" alt="" width={20} height={18} />
        <span className={styles.startLabel}>start</span>
      </button>

      {taskbar.showQuickLaunch && quickLaunchApps.length > 0 && (
        <ul className={styles.quickLaunch} aria-label="Quick Launch">
          {quickLaunchApps.map((app) => (
            <li key={app.id}>
              <button
                type="button"
                className={styles.quickLaunchButton}
                title={app.name}
                onClick={() => onLaunch(app)}
              >
                <Image src={app.icon} alt={app.name} width={16} height={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul className={styles.tasks} aria-label="Open windows">
        {windows.map(({ app }) => {
          const active = app.id === activeWindowId;
          return (
            <li key={app.id} className={styles.taskItem}>
              <button
                type="button"
                className={active ? `${styles.task} ${styles.taskActive}` : styles.task}
                aria-pressed={active}
                title={app.name}
                onClick={() => onTaskClick(app.id)}
              >
                <Image src={app.icon} alt="" width={16} height={16} />
                <span className={styles.taskLabel}>{app.name}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className={styles.tray}>
        {fullscreen.supported && (
          <button
            type="button"
            className={fullscreen.active ? `${styles.trayButton} ${styles.trayButtonActive}` : styles.trayButton}
            aria-pressed={fullscreen.active}
            title={fullscreen.active ? "Exit full screen" : "Full screen"}
            onClick={toggleFullscreen}
          >
            <Image src="/icons/system/fullscreen.png" alt={fullscreen.active ? "Exit full screen" : "Full screen"} width={16} height={16} />
          </button>
        )}
        <Image src="/icons/system/volume.png" alt="" width={16} height={16} title="Volume" />
        {taskbar.showClock && <Clock className={styles.clock} />}
      </div>
    </footer>
  );
}
