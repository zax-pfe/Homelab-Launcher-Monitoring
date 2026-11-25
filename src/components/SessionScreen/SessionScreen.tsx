"use client";

import Image from "next/image";
import { getAvatar } from "@/lib/personalization";
import { usePreferences } from "@/lib/preferences";
import styles from "./SessionScreen.module.scss";

export type SessionState = "active" | "loggedOff" | "shutDown";

type Props = {
  state: Exclude<SessionState, "active">;
  onResume: () => void;
};

/** Simulated Log Off (welcome screen) and Turn Off (shutdown screen). */
export default function SessionScreen({ state, onResume }: Props) {
  const { user } = usePreferences();
  const avatar = getAvatar(user.avatar);

  if (state === "shutDown") {
    return (
      <button type="button" className={styles.shutdown} onClick={onResume} autoFocus>
        <span className={styles.shuttingDown}>Shutting down...</span>
        <span className={styles.safeToTurnOff}>
          It is now safe to turn off your computer.
          <small>Click anywhere to start again.</small>
        </span>
      </button>
    );
  }

  return (
    <div className={styles.welcome}>
      <div className={styles.topBar} />
      <div className={styles.middle}>
        <div className={styles.brand}>
          <Image className={styles.flag} src="/ui/xp-flag.png" alt="" width={80} height={80} />
          <span className={styles.logo}>
            Homelab <em>xp</em>
          </span>
          <span>To begin, click your user name</span>
        </div>
        <div className={styles.divider} />
        <button type="button" className={styles.userTile} onClick={onResume} autoFocus>
          <Image className={styles.userAvatar} src={avatar.src} alt="" width={48} height={48} />
          <span className={styles.userName}>{user.name}</span>
        </button>
      </div>
      <div className={styles.bottomBar} />
    </div>
  );
}
