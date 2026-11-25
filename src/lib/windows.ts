// State of the internal app windows (Phase 10). Pure reducer, used by Shell.
//
// Windows are kept in opening order and stacked with a `z` counter instead of
// being reordered: moving an <iframe> in the DOM would reload the service.

import type { AppConfig } from "@/types/app";

export type Bounds = { x: number; y: number; width: number; height: number };

export type AppWindowState = {
  app: AppConfig;
  bounds: Bounds;
  /** Stacking order: higher is on top. */
  z: number;
  minimized: boolean;
  maximized: boolean;
};

export type WindowAction =
  | { type: "open"; app: AppConfig; bounds: Bounds }
  | { type: "focus"; id: string }
  | { type: "minimize"; id: string }
  | { type: "toggleMaximize"; id: string }
  | { type: "setBounds"; id: string; bounds: Bounds }
  | { type: "close"; id: string };

function topZ(windows: readonly AppWindowState[]) {
  return windows.reduce((max, w) => Math.max(max, w.z), 0);
}

function update(
  windows: readonly AppWindowState[],
  id: string,
  change: (w: AppWindowState) => Partial<AppWindowState>,
): AppWindowState[] {
  return windows.map((w) => (w.app.id === id ? { ...w, ...change(w) } : w));
}

/** Restores (if minimized) and brings a window on top. */
function focus(windows: readonly AppWindowState[], id: string): AppWindowState[] {
  const z = topZ(windows) + 1;
  return update(windows, id, () => ({ z, minimized: false }));
}

export function windowsReducer(
  windows: readonly AppWindowState[],
  action: WindowAction,
): readonly AppWindowState[] {
  switch (action.type) {
    case "open":
      // One window per app: launching it again just brings it back.
      if (windows.some((w) => w.app.id === action.app.id)) return focus(windows, action.app.id);
      return [
        ...windows,
        { app: action.app, bounds: action.bounds, z: topZ(windows) + 1, minimized: false, maximized: false },
      ];
    case "focus":
      if (getActiveWindowId(windows) === action.id) return windows;
      return focus(windows, action.id);
    case "minimize":
      return update(windows, action.id, () => ({ minimized: true }));
    case "toggleMaximize":
      return update(focus(windows, action.id), action.id, (w) => ({ maximized: !w.maximized }));
    case "setBounds":
      return update(windows, action.id, () => ({ bounds: action.bounds }));
    case "close":
      return windows.filter((w) => w.app.id !== action.id);
  }
}

/** The focused window: the topmost one that is not minimized. */
export function getActiveWindowId(windows: readonly AppWindowState[]): string | null {
  let active: AppWindowState | null = null;
  for (const w of windows) {
    if (!w.minimized && (!active || w.z > active.z)) active = w;
  }
  return active?.app.id ?? null;
}
