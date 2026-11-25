import rawApps from "@/config/apps.json";
import type { AppConfig, OpenMode } from "@/types/app";

const STRING_KEYS = ["id", "name", "description", "url", "icon", "category"] as const;
const BOOLEAN_KEYS = ["desktop", "startMenu", "enabled"] as const;
const OPEN_MODES: readonly OpenMode[] = ["window", "tab"];

/** An entry as written in apps.json, where `openMode` may be omitted. */
type CatalogEntry = Omit<AppConfig, "openMode"> & { openMode?: OpenMode };

function isCatalogEntry(value: unknown): value is CatalogEntry {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    STRING_KEYS.every((key) => typeof record[key] === "string" && record[key] !== "") &&
    BOOLEAN_KEYS.every((key) => typeof record[key] === "boolean") &&
    (record.openMode === undefined || OPEN_MODES.includes(record.openMode as OpenMode))
  );
}

/** Validates the JSON catalog: invalid entries and duplicate ids are skipped with a warning. */
function parseCatalog(entries: unknown[]): AppConfig[] {
  const seen = new Set<string>();
  const apps: AppConfig[] = [];

  for (const entry of entries) {
    if (!isCatalogEntry(entry)) {
      console.warn(`[apps] Invalid entry in apps.json, skipped: ${JSON.stringify(entry)}`);
      continue;
    }
    if (seen.has(entry.id)) {
      console.warn(`[apps] Duplicate id "${entry.id}" in apps.json, skipped.`);
      continue;
    }
    seen.add(entry.id);
    apps.push({ ...entry, openMode: entry.openMode ?? "tab" });
  }

  return apps;
}

const catalog = parseCatalog(rawApps);

/** All enabled apps, in catalog order. */
export function getApps(): AppConfig[] {
  return catalog.filter((app) => app.enabled);
}

export function getDesktopApps(): AppConfig[] {
  return getApps().filter((app) => app.desktop);
}

export function getStartMenuApps(): AppConfig[] {
  return getApps().filter((app) => app.startMenu);
}

/** Groups apps by category, categories in order of first appearance. */
export function groupByCategory(apps: AppConfig[]): Map<string, AppConfig[]> {
  const groups = new Map<string, AppConfig[]>();
  for (const app of apps) {
    groups.set(app.category, [...(groups.get(app.category) ?? []), app]);
  }
  return groups;
}
