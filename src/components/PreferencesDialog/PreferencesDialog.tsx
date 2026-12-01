"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import Window from "@/components/Window/Window";
import { AVATARS, WALLPAPERS, getWallpaper } from "@/lib/personalization";
import {
  DEFAULT_PREFERENCES,
  MAX_NAME_LENGTH,
  resetIconPositions,
  resetPreferences,
  updatePreferences,
  usePreferences,
  type Preferences,
} from "@/lib/preferences";
import controls from "@/styles/controls.module.scss";
import styles from "./PreferencesDialog.module.scss";

export type PreferencesTab = "user" | "desktop" | "taskbar";

const TABS: { id: PreferencesTab; label: string }[] = [
  { id: "user", label: "User" },
  { id: "desktop", label: "Desktop" },
  { id: "taskbar", label: "Taskbar" },
];

type Props = {
  initialTab: PreferencesTab;
  onClose: () => void;
};

/** XP-style property sheet. Changes apply (and persist) immediately. */
export default function PreferencesDialog({ initialTab, onClose }: Props) {
  const preferences = usePreferences();
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleReset() {
    if (window.confirm("Restore all settings (user, desktop, Start menu, taskbar) to their defaults?")) {
      resetPreferences();
    }
  }

  return (
    <div className={styles.overlay}>
      <Window className={styles.window} title="Properties" aria-modal="true" onClose={onClose}>
        <div className={styles.content}>
          <div className={styles.tabs} role="tablist">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? `${styles.tab} ${styles.selectedTab}` : styles.tab}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className={styles.panel} role="tabpanel">
            {tab === "user" && <UserTab preferences={preferences} />}
            {tab === "desktop" && <DesktopTab preferences={preferences} />}
            {tab === "taskbar" && <TaskbarTab preferences={preferences} />}
          </div>

          <div className={styles.actions}>
            <button type="button" className={controls.button} onClick={handleReset}>
              Restore Defaults
            </button>
            <button type="button" className={controls.button} onClick={onClose} autoFocus>
              OK
            </button>
          </div>
        </div>
      </Window>
    </div>
  );
}

type TabProps = { preferences: Preferences };

function UserTab({ preferences: { user } }: TabProps) {
  function setUser(patch: Partial<Preferences["user"]>) {
    updatePreferences((p) => ({ ...p, user: { ...p.user, ...patch } }));
  }

  return (
    <>
      <fieldset className={controls.group}>
        <legend>Session</legend>
        <label className={controls.field}>
          User name:
          <input
            className={controls.input}
            value={user.name}
            maxLength={MAX_NAME_LENGTH}
            onChange={(event) => setUser({ name: event.target.value })}
            // An empty name is not valid: fall back to the default one.
            onBlur={() => !user.name.trim() && setUser({ name: DEFAULT_PREFERENCES.user.name })}
          />
        </label>
      </fieldset>

      <fieldset className={controls.group}>
        <legend>Picture</legend>
        <div className={styles.avatars} role="radiogroup" aria-label="Picture">
          {AVATARS.map((avatar) => (
            <label
              key={avatar.id}
              className={avatar.id === user.avatar ? `${styles.avatar} ${styles.avatarSelected}` : styles.avatar}
              title={avatar.name}
            >
              <input
                type="radio"
                name="avatar"
                className={controls.visuallyHidden}
                checked={avatar.id === user.avatar}
                onChange={() => setUser({ avatar: avatar.id })}
              />
              <Image src={avatar.src} alt={avatar.name} width={48} height={48} />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

function DesktopTab({ preferences: { desktop } }: TabProps) {
  const wallpaper = getWallpaper(desktop.wallpaper);

  function setDesktop(patch: Partial<Preferences["desktop"]>) {
    updatePreferences((p) => ({ ...p, desktop: { ...p.desktop, ...patch } }));
  }

  return (
    <>
      <div className={styles.monitor} aria-hidden="true">
        <div
          className={styles.screen}
          style={{ backgroundImage: wallpaper.src ? `url(${wallpaper.src})` : "none" }}
        />
      </div>

      <fieldset className={controls.group}>
        <legend>Background</legend>
        <select
          className={controls.listBox}
          size={Math.min(WALLPAPERS.length, 5)}
          value={desktop.wallpaper}
          aria-label="Background"
          onChange={(event) => setDesktop({ wallpaper: event.target.value })}
        >
          {WALLPAPERS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset className={controls.group}>
        <legend>Icons</legend>
        <label className={controls.checkbox}>
          <input
            type="checkbox"
            checked={desktop.iconSize === "large"}
            onChange={(event) => setDesktop({ iconSize: event.target.checked ? "large" : "normal" })}
          />
          Use large icons
        </label>
        <button type="button" className={controls.button} onClick={resetIconPositions}>
          Arrange Icons
        </button>
      </fieldset>
    </>
  );
}

function TaskbarTab({ preferences: { taskbar } }: TabProps) {
  function setTaskbar(patch: Partial<Preferences["taskbar"]>) {
    updatePreferences((p) => ({ ...p, taskbar: { ...p.taskbar, ...patch } }));
  }

  return (
    <fieldset className={controls.group}>
      <legend>Taskbar appearance</legend>
      <label className={controls.checkbox}>
        <input
          type="checkbox"
          checked={taskbar.showQuickLaunch}
          onChange={(event) => setTaskbar({ showQuickLaunch: event.target.checked })}
        />
        Show Quick Launch (pinned Start menu apps)
      </label>
      <label className={controls.checkbox}>
        <input
          type="checkbox"
          checked={taskbar.showClock}
          onChange={(event) => setTaskbar({ showClock: event.target.checked })}
        />
        Show the clock
      </label>
    </fieldset>
  );
}
