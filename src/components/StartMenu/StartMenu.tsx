"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { PreferencesTab } from "@/components/PreferencesDialog/PreferencesDialog";
import type { SessionState } from "@/components/SessionScreen/SessionScreen";
import { groupByCategory } from "@/lib/catalog";
import { getAvatar } from "@/lib/personalization";
import { resetIconPositions, toggleFavorite, usePreferences } from "@/lib/preferences";
import type { AppConfig } from "@/types/app";
import styles from "./StartMenu.module.scss";

type Props = {
  open: boolean;
  /** Apps flagged `startMenu` in the catalog. */
  apps: AppConfig[];
  /** Pinned apps, in the user's order. */
  favorites: AppConfig[];
  onLaunch: (app: AppConfig) => void;
  onClose: () => void;
  onOpenPreferences: (tab: PreferencesTab) => void;
  /** Opens the "Add or Remove Programs" dialog (service catalog editor). */
  onOpenServices: () => void;
  onSessionChange: (state: Exclude<SessionState, "active">) => void;
};

type ContextMenu = { app: AppConfig; x: number; y: number };

const SYSTEM_ITEMS: { tab: PreferencesTab; label: string; icon: string }[] = [
  { tab: "user", label: "User Accounts", icon: "/icons/system/user-accounts.png" },
  { tab: "desktop", label: "Display", icon: "/icons/system/display.png" },
  { tab: "taskbar", label: "Taskbar and Start Menu", icon: "/icons/system/taskbar.png" },
];

export default function StartMenu({
  open,
  apps,
  favorites,
  onLaunch,
  onClose,
  onOpenPreferences,
  onOpenServices,
  onSessionChange,
}: Props) {
  const { user } = usePreferences();
  const menuRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLUListElement>(null);
  const [allProgramsOpen, setAllProgramsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);

  // Start fresh every time the menu closes.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setAllProgramsOpen(false);
      setContextMenu(null);
    }
  }

  // Close on outside press (except the Start button, which toggles) and on Escape.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (menuRef.current?.contains(target) || target.closest("[data-start-button]")) return;
      onClose();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    // Capture phase: desktop icons stop propagation of their own presses.
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    // Clicking into an app window (iframe) only shows up as the page losing focus.
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", onClose);
    };
  }, [open, onClose]);

  const favoriteIds = new Set(favorites.map((app) => app.id));
  const otherApps = apps.filter((app) => !favoriteIds.has(app.id));
  const categories = [...groupByCategory(apps)];
  const avatar = getAvatar(user.avatar);

  function launch(app: AppConfig) {
    onLaunch(app);
    onClose();
  }

  function showContextMenu(event: MouseEvent, app: AppConfig) {
    event.preventDefault();
    const bounds = menuRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setContextMenu({ app, x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  }

  function renderAppItem(app: AppConfig, pinned: boolean) {
    return (
      <li key={app.id}>
        <button
          type="button"
          className={styles.appItem}
          title={app.description}
          onClick={() => launch(app)}
          onContextMenu={(event) => showContextMenu(event, app)}
        >
          <Image src={app.icon} alt="" width={32} height={32} loading="eager" />
          <span className={styles.appText}>
            <span className={pinned ? styles.pinnedName : undefined}>{app.name}</span>
            {pinned && <span className={styles.appDescription}>{app.description}</span>}
          </span>
        </button>
      </li>
    );
  }

  return (
    <div
      ref={menuRef}
      className={open ? `${styles.menu} ${styles.open}` : styles.menu}
      inert={!open}
      aria-label="Start menu"
      onPointerDown={(event) => {
        if (!contextMenuRef.current?.contains(event.target as Node)) setContextMenu(null);
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <header className={styles.header}>
        <Image className={styles.avatar} src={avatar.src} alt="" width={42} height={42} />
        <span className={styles.userName}>{user.name}</span>
      </header>

      <div className={styles.body}>
        <div className={styles.left}>
          {favorites.length > 0 && (
            <ul className={styles.appList}>{favorites.map((app) => renderAppItem(app, true))}</ul>
          )}
          {favorites.length > 0 && otherApps.length > 0 && <hr className={styles.separator} />}
          {otherApps.length > 0 && (
            <ul className={styles.appList}>{otherApps.map((app) => renderAppItem(app, false))}</ul>
          )}

          <div
            className={styles.allPrograms}
            onMouseEnter={() => setAllProgramsOpen(true)}
            onMouseLeave={() => setAllProgramsOpen(false)}
          >
            <hr className={styles.separator} />
            <button
              type="button"
              className={allProgramsOpen ? `${styles.allProgramsButton} ${styles.active}` : styles.allProgramsButton}
              aria-expanded={allProgramsOpen}
              onClick={() => setAllProgramsOpen((value) => !value)}
            >
              All Programs
              <Image src="/ui/arrow.png" alt="" width={16} height={24} />
            </button>

            {allProgramsOpen && (
              <ul className={styles.flyout}>
                {categories.map(([category, categoryApps]) => (
                  <li key={category} className={styles.category}>
                    <button type="button" className={styles.flyoutItem}>
                      <Image src="/icons/system/folder.png" alt="" width={16} height={16} />
                      <span className={styles.flyoutLabel}>{category}</span>
                      <span className={styles.arrow} />
                    </button>
                    <ul className={`${styles.flyout} ${styles.submenu}`}>
                      {categoryApps.map((app) => (
                        <li key={app.id}>
                          <button
                            type="button"
                            className={styles.flyoutItem}
                            title={app.description}
                            onClick={() => launch(app)}
                            onContextMenu={(event) => showContextMenu(event, app)}
                          >
                            <Image src={app.icon} alt="" width={16} height={16} />
                            <span className={styles.flyoutLabel}>{app.name}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <ul className={styles.right}>
          {SYSTEM_ITEMS.map((item) => (
            <li key={item.tab}>
              <button type="button" className={styles.systemItem} onClick={() => onOpenPreferences(item.tab)}>
                <Image src={item.icon} alt="" width={24} height={24} />
                {item.label}
              </button>
            </li>
          ))}
          <li>
            <button type="button" className={styles.systemItem} title="Add, edit or remove homelab services" onClick={onOpenServices}>
              <Image src="/icons/system/add-remove-programs.png" alt="" width={24} height={24} />
              Add or Remove Programs
            </button>
          </li>
          <li>
            <hr className={styles.systemSeparator} />
          </li>
          <li>
            <button
              type="button"
              className={styles.systemItem}
              title="Put desktop icons back in their default places"
              onClick={() => {
                resetIconPositions();
                onClose();
              }}
            >
              <Image src="/icons/system/arrange.png" alt="" width={24} height={24} />
              Arrange Icons
            </button>
          </li>
        </ul>
      </div>

      <footer className={styles.footer}>
        <button type="button" className={styles.footerButton} onClick={() => onSessionChange("loggedOff")}>
          <Image src="/icons/system/log-off.png" alt="" width={22} height={22} />
          Log Off
        </button>
        <button type="button" className={styles.footerButton} onClick={() => onSessionChange("shutDown")}>
          <Image src="/icons/system/turn-off.png" alt="" width={22} height={22} />
          Turn Off Computer
        </button>
      </footer>

      {contextMenu && (
        <ul
          ref={contextMenuRef}
          className={styles.contextMenu}
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <li>
            <button type="button" className={styles.contextItem} onClick={() => launch(contextMenu.app)}>
              <strong>Open</strong>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={styles.contextItem}
              onClick={() => {
                toggleFavorite(contextMenu.app.id);
                setContextMenu(null);
              }}
            >
              {favoriteIds.has(contextMenu.app.id) ? "Unpin from Start menu" : "Pin to Start menu"}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
