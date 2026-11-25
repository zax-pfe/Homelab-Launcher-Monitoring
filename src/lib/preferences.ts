// User preferences, independent from the app catalog.
//
// Persisted in localStorage and exposed as an external store for
// useSyncExternalStore: the server snapshot is always the defaults, the client
// snapshot is read from storage, so hydration never mismatches.
//
// Loading: defaults → saved data → migrate (by version) → sanitize field by
// field (invalid or missing fields fall back to their default).

import { useSyncExternalStore } from "react";
import { AVATARS, WALLPAPERS } from "@/lib/personalization";

export type IconSize = "normal" | "large";

/** Fractions (0..1) of the free desktop area, so positions survive resolution changes. */
export type IconPosition = { x: number; y: number };

export type Preferences = {
  version: number;
  user: { name: string; avatar: string };
  desktop: {
    wallpaper: string;
    iconSize: IconSize;
    iconPositions: Readonly<Record<string, IconPosition>>;
  };
  startMenu: { favorites: readonly string[] };
  taskbar: { showQuickLaunch: boolean; showClock: boolean };
};

/** Bump when the shape changes, and add a step in `migrate`. */
const CURRENT_VERSION = 1;
const STORAGE_KEY = "homelab-xp:preferences";
/** Phase 04 stored icon positions on their own under this key. */
const LEGACY_POSITIONS_KEY = "homelab-xp:icon-positions";
export const MAX_NAME_LENGTH = 32;

export const DEFAULT_PREFERENCES: Preferences = {
  version: CURRENT_VERSION,
  user: { name: "User", avatar: AVATARS[0].id },
  desktop: { wallpaper: WALLPAPERS[0].id, iconSize: "normal", iconPositions: {} },
  startMenu: { favorites: ["immich", "jellyfin"] },
  taskbar: { showQuickLaunch: true, showClock: true },
};

// ---------------------------------------------------------------------------
// Validation

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function isFraction(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

function sanitizePositions(value: unknown): Record<string, IconPosition> {
  const positions: Record<string, IconPosition> = {};
  for (const [id, position] of Object.entries(asRecord(value))) {
    const { x, y } = asRecord(position);
    if (isFraction(x) && isFraction(y)) positions[id] = { x, y };
  }
  return positions;
}

function pick<T>(value: unknown, isValid: (value: unknown) => value is T, fallback: T): T {
  return isValid(value) ? value : fallback;
}

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isName = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "" && value.length <= MAX_NAME_LENGTH;
const isAvatarId = (value: unknown): value is string => AVATARS.some((avatar) => avatar.id === value);
const isWallpaperId = (value: unknown): value is string =>
  WALLPAPERS.some((wallpaper) => wallpaper.id === value);
const isIconSize = (value: unknown): value is IconSize => value === "normal" || value === "large";
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function sanitize(data: UnknownRecord): Preferences {
  const defaults = DEFAULT_PREFERENCES;
  const user = asRecord(data.user);
  const desktop = asRecord(data.desktop);
  const startMenu = asRecord(data.startMenu);
  const taskbar = asRecord(data.taskbar);

  return {
    version: CURRENT_VERSION,
    user: {
      name: pick(user.name, isName, defaults.user.name),
      avatar: pick(user.avatar, isAvatarId, defaults.user.avatar),
    },
    desktop: {
      wallpaper: pick(desktop.wallpaper, isWallpaperId, defaults.desktop.wallpaper),
      iconSize: pick(desktop.iconSize, isIconSize, defaults.desktop.iconSize),
      iconPositions: sanitizePositions(desktop.iconPositions),
    },
    startMenu: {
      favorites: [...new Set(pick(startMenu.favorites, isStringArray, [...defaults.startMenu.favorites]))],
    },
    taskbar: {
      showQuickLaunch: pick(taskbar.showQuickLaunch, isBoolean, defaults.taskbar.showQuickLaunch),
      showClock: pick(taskbar.showClock, isBoolean, defaults.taskbar.showClock),
    },
  };
}

/**
 * Upgrades data saved by an older version of the app. Version 1 is the first
 * shape, so there is nothing to do yet. On the next shape change, add a step:
 *   if (version < 2) data = { ...data, taskbar: { ...asRecord(data.taskbar), autoHide: false } };
 * Fields that are simply added or removed need no step: `sanitize` fills them with defaults.
 */
function migrate(data: UnknownRecord): UnknownRecord {
  return data;
}

// ---------------------------------------------------------------------------
// Storage

function readJson(key: string): unknown {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function load(): Preferences {
  try {
    const saved = readJson(STORAGE_KEY);
    if (saved !== null) return sanitize(migrate(asRecord(saved)));

    // First run after Phase 04: adopt the icon positions saved on their own.
    const legacyPositions = readJson(LEGACY_POSITIONS_KEY);
    if (legacyPositions !== null) {
      return sanitize({ desktop: { iconPositions: legacyPositions } });
    }
  } catch {
    // Corrupted JSON or storage unavailable: use the defaults.
  }
  return DEFAULT_PREFERENCES;
}

function persist(preferences: Preferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    localStorage.removeItem(LEGACY_POSITIONS_KEY);
  } catch {
    // Storage full or unavailable: changes still apply for this session.
  }
}

// ---------------------------------------------------------------------------
// External store

let cache: Preferences | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

// Keeps several open tabs in sync.
function handleStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  cache = null;
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorage);
  };
}

function getSnapshot(): Preferences {
  cache ??= load();
  return cache;
}

function getServerSnapshot(): Preferences {
  return DEFAULT_PREFERENCES;
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function updatePreferences(update: (current: Preferences) => Preferences) {
  cache = update(getSnapshot());
  persist(cache);
  notify();
}

export function resetPreferences() {
  cache = DEFAULT_PREFERENCES;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_POSITIONS_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
  notify();
}

// ---------------------------------------------------------------------------
// Focused updates used by the UI

/** Saves the position of one or several icons (a dragged group) at once. */
export function setIconPositions(positions: Readonly<Record<string, IconPosition>>) {
  updatePreferences((p) => ({
    ...p,
    desktop: { ...p.desktop, iconPositions: { ...p.desktop.iconPositions, ...positions } },
  }));
}

export function resetIconPositions() {
  updatePreferences((p) => ({ ...p, desktop: { ...p.desktop, iconPositions: {} } }));
}

export function toggleFavorite(id: string) {
  updatePreferences((p) => {
    const favorites = p.startMenu.favorites;
    return {
      ...p,
      startMenu: {
        favorites: favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id],
      },
    };
  });
}

