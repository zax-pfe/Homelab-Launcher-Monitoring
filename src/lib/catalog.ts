// Service catalog rules, shared by the server (reading / saving the catalog)
// and the client (filters, "Add or Remove Programs" form validation).

import type { AppConfig, OpenMode } from "@/types/app";

export const OPEN_MODES: readonly OpenMode[] = ["window", "tab"];

export const LIMITS = { name: 40, description: 120, category: 30, url: 2048 } as const;

const STRING_KEYS = ["id", "name", "description", "url", "icon", "category"] as const;
const BOOLEAN_KEYS = ["desktop", "startMenu", "enabled"] as const;

/** Only web addresses: anything else (javascript:, data:…) could run code in the desktop. */
export function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** A file served by this app ("/icons/…", "/api/icons/…") or a plain web image address. */
export function isIconPath(value: string): boolean {
  if (/^\/(?!\/)[\w./-]+$/.test(value)) return !value.includes("..");
  return isWebUrl(value) && !/[\s"'()\\]/.test(value);
}

/** Why an app entry is invalid, or null when it is valid. */
export function validateApp(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return "Invalid entry.";
  const app = value as Record<string, unknown>;

  for (const key of STRING_KEYS) {
    if (typeof app[key] !== "string") return `Missing "${key}".`;
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof app[key] !== "boolean") return `Missing "${key}".`;
  }
  if (app.openMode !== undefined && !OPEN_MODES.includes(app.openMode as OpenMode)) {
    return "Unknown open mode.";
  }

  const { id, name, description, url, icon, category } = app as Record<(typeof STRING_KEYS)[number], string>;
  if (!/^[a-z0-9-]+$/.test(id)) return "Invalid identifier.";
  if (!name.trim()) return "The name is required.";
  if (name.length > LIMITS.name) return `The name is limited to ${LIMITS.name} characters.`;
  if (description.length > LIMITS.description) {
    return `The description is limited to ${LIMITS.description} characters.`;
  }
  if (!category.trim()) return "The category is required.";
  if (category.length > LIMITS.category) return `The category is limited to ${LIMITS.category} characters.`;
  if (url.length > LIMITS.url || !isWebUrl(url)) return "The address must start with http:// or https://.";
  if (!isIconPath(icon)) return "Invalid icon.";
  return null;
}

function normalize(app: AppConfig): AppConfig {
  return {
    id: app.id,
    name: app.name.trim(),
    description: app.description.trim(),
    url: app.url.trim(),
    icon: app.icon,
    category: app.category.trim(),
    desktop: app.desktop,
    startMenu: app.startMenu,
    enabled: app.enabled,
    openMode: app.openMode ?? "tab",
  };
}

/** Lenient read: invalid entries and duplicate ids are skipped with a warning. */
export function parseCatalog(entries: unknown): AppConfig[] {
  if (!Array.isArray(entries)) {
    console.warn("[catalog] The catalog is not a list, ignored.");
    return [];
  }
  const seen = new Set<string>();
  const apps: AppConfig[] = [];
  for (const entry of entries) {
    const error = validateApp(entry);
    if (error) {
      console.warn(`[catalog] Invalid entry skipped (${error}): ${JSON.stringify(entry)}`);
      continue;
    }
    const app = entry as AppConfig;
    if (seen.has(app.id)) {
      console.warn(`[catalog] Duplicate id "${app.id}" skipped.`);
      continue;
    }
    seen.add(app.id);
    apps.push(normalize(app));
  }
  return apps;
}

/** Strict check before saving: the whole catalog is refused if one entry is wrong. */
export function validateCatalog(
  entries: unknown,
): { ok: true; apps: AppConfig[] } | { ok: false; error: string } {
  if (!Array.isArray(entries)) return { ok: false, error: "The catalog must be a list." };
  const seen = new Set<string>();
  for (const entry of entries) {
    const error = validateApp(entry);
    const label = (entry as { name?: unknown })?.name;
    if (error) return { ok: false, error: typeof label === "string" && label ? `${label}: ${error}` : error };
    const { id } = entry as AppConfig;
    if (seen.has(id)) return { ok: false, error: `Two services share the identifier "${id}".` };
    seen.add(id);
  }
  return { ok: true, apps: (entries as AppConfig[]).map(normalize) };
}

/** Identifier derived from a name ("Home Assistant" → "home-assistant"), unique among `taken`. */
export function uniqueId(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "service";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

// --- Filters ------------------------------------------------------------------

export function enabledApps(apps: readonly AppConfig[]): AppConfig[] {
  return apps.filter((app) => app.enabled);
}

export function desktopApps(apps: readonly AppConfig[]): AppConfig[] {
  return enabledApps(apps).filter((app) => app.desktop);
}

export function startMenuApps(apps: readonly AppConfig[]): AppConfig[] {
  return enabledApps(apps).filter((app) => app.startMenu);
}

/** Groups apps by category, categories in order of first appearance. */
export function groupByCategory(apps: readonly AppConfig[]): Map<string, AppConfig[]> {
  const groups = new Map<string, AppConfig[]>();
  for (const app of apps) {
    groups.set(app.category, [...(groups.get(app.category) ?? []), app]);
  }
  return groups;
}
