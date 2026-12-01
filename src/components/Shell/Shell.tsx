"use client";

import { useReducer, useState } from "react";
import AppWindow from "@/components/AppWindow/AppWindow";
import Desktop from "@/components/Desktop/Desktop";
import PreferencesDialog, { type PreferencesTab } from "@/components/PreferencesDialog/PreferencesDialog";
import ServicesDialog from "@/components/ServicesDialog/ServicesDialog";
import SessionScreen, { type SessionState } from "@/components/SessionScreen/SessionScreen";
import StartMenu from "@/components/StartMenu/StartMenu";
import Taskbar from "@/components/Taskbar/Taskbar";
import { desktopApps, startMenuApps } from "@/lib/catalog";
import { openInNewTab } from "@/lib/openInNewTab";
import { usePreferences } from "@/lib/preferences";
import { getActiveWindowId, windowsReducer, type Bounds } from "@/lib/windows";
import type { AppConfig } from "@/types/app";
import styles from "./Shell.module.scss";

/** Default size of a new window, and offset between cascaded windows. */
const DEFAULT_WINDOW = { width: 1000, height: 680, margin: 20, cascade: 28 };

type Props = {
  /** Full service catalog (including disabled services), read from the server. */
  catalog: AppConfig[];
  /** Icons uploaded from the "Add or Remove Programs" dialog. */
  uploadedIcons: string[];
};

/** Client root: owns the cross-component UI state (windows, Start Menu, dialogs, session). */
export default function Shell({ catalog, uploadedIcons }: Props) {
  const { startMenu } = usePreferences();
  const [startOpen, setStartOpen] = useState(false);
  const [preferencesTab, setPreferencesTab] = useState<PreferencesTab | null>(null);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [session, setSession] = useState<SessionState>("active");
  const [windows, dispatch] = useReducer(windowsReducer, []);

  const activeWindowId = getActiveWindowId(windows);
  const menuApps = startMenuApps(catalog);

  // Favorites in the user's order; ids of removed/disabled apps are ignored.
  const favorites = startMenu.favorites
    .map((id) => menuApps.find((app) => app.id === id))
    .filter((app): app is AppConfig => app !== undefined);

  /** Cascades new windows from the top-left, sized to fit the screen. */
  function newWindowBounds(): Bounds {
    const area = document.querySelector("[data-window-area]")?.getBoundingClientRect();
    const areaWidth = area?.width ?? window.innerWidth;
    const areaHeight = area?.height ?? window.innerHeight;
    const { width, height, margin, cascade } = DEFAULT_WINDOW;
    const offset = (windows.length % 6) * cascade;
    const w = Math.min(width, areaWidth - 2 * margin);
    const h = Math.min(height, areaHeight - 2 * margin);
    return {
      x: Math.max(Math.min(margin * 3 + offset, areaWidth - w), 0),
      y: Math.max(Math.min(margin + offset, areaHeight - h), 0),
      width: Math.max(w, 0),
      height: Math.max(h, 0),
    };
  }

  function launch(app: AppConfig) {
    if (app.openMode === "window") dispatch({ type: "open", app, bounds: newWindowBounds() });
    else openInNewTab(app.url);
  }

  return (
    <>
      <Desktop apps={desktopApps(catalog)} onLaunch={launch} />

      <div className={styles.windowArea} data-window-area>
        {windows.map((state) => {
          const id = state.app.id;
          return (
            <AppWindow
              key={id}
              state={state}
              active={id === activeWindowId}
              onFocus={() => dispatch({ type: "focus", id })}
              onMinimize={() => dispatch({ type: "minimize", id })}
              onToggleMaximize={() => dispatch({ type: "toggleMaximize", id })}
              onClose={() => dispatch({ type: "close", id })}
              onBoundsChange={(bounds) => dispatch({ type: "setBounds", id, bounds })}
            />
          );
        })}
      </div>

      <StartMenu
        open={startOpen}
        apps={menuApps}
        favorites={favorites}
        onLaunch={launch}
        onClose={() => setStartOpen(false)}
        onOpenPreferences={(tab) => {
          setStartOpen(false);
          setPreferencesTab(tab);
        }}
        onOpenServices={() => {
          setStartOpen(false);
          setServicesOpen(true);
        }}
        onSessionChange={(state) => {
          setStartOpen(false);
          setSession(state);
        }}
      />
      <Taskbar
        startOpen={startOpen}
        onToggleStart={() => setStartOpen((open) => !open)}
        quickLaunchApps={favorites}
        onLaunch={launch}
        windows={windows}
        activeWindowId={activeWindowId}
        // XP behaviour: clicking the active window's button minimizes it.
        onTaskClick={(id) => dispatch({ type: id === activeWindowId ? "minimize" : "focus", id })}
      />
      {preferencesTab && (
        <PreferencesDialog initialTab={preferencesTab} onClose={() => setPreferencesTab(null)} />
      )}
      {servicesOpen && (
        <ServicesDialog catalog={catalog} uploadedIcons={uploadedIcons} onClose={() => setServicesOpen(false)} />
      )}
      {session !== "active" && (
        <SessionScreen state={session} onResume={() => setSession("active")} />
      )}
    </>
  );
}
