// Server-side storage of the service catalog and of uploaded icons.
//
// Everything lives in DATA_DIR (default ./data; /app/data in Docker, on a
// volume). Until the catalog is first saved from the UI, the default catalog
// bundled in src/config/apps.json is used.

import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import defaultCatalog from "@/config/apps.json";
import { parseCatalog } from "@/lib/catalog";
import type { AppConfig } from "@/types/app";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const CATALOG_FILE = path.join(DATA_DIR, "apps.json");
const ICONS_DIR = path.join(DATA_DIR, "icons");

/** Public URL prefix of uploaded icons (served by app/api/icons/[file]/route.ts). */
export const UPLOADED_ICONS_URL = "/api/icons";

export const ICON_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
} as const;
export type IconExtension = keyof typeof ICON_TYPES;

/** Uploaded icon file names are generated, never user-provided. */
const UPLOADED_ICON_NAME = /^[0-9a-f-]{36}\.(png|jpg|gif|webp)$/;

function isMissingFile(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

/** Writes through a temporary file so a crash never leaves a half-written file. */
async function writeAtomically(file: string, data: string | Uint8Array) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, data);
  await rename(temporary, file);
}

export async function readCatalog(): Promise<AppConfig[]> {
  try {
    return parseCatalog(JSON.parse(await readFile(CATALOG_FILE, "utf8")));
  } catch (error) {
    if (!isMissingFile(error)) console.error(`[catalog] Cannot read ${CATALOG_FILE}, using the default catalog.`, error);
    return parseCatalog(defaultCatalog);
  }
}

export async function writeCatalog(apps: readonly AppConfig[]) {
  await writeAtomically(CATALOG_FILE, `${JSON.stringify(apps, null, 2)}\n`);
}

export async function listUploadedIcons(): Promise<string[]> {
  try {
    const files = await readdir(ICONS_DIR);
    return files.filter((file) => UPLOADED_ICON_NAME.test(file)).map((file) => `${UPLOADED_ICONS_URL}/${file}`);
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

export async function saveUploadedIcon(bytes: Uint8Array, extension: IconExtension): Promise<string> {
  const file = `${randomUUID()}.${extension}`;
  await writeAtomically(path.join(ICONS_DIR, file), bytes);
  return `${UPLOADED_ICONS_URL}/${file}`;
}

/** Reads an uploaded icon by file name, or null if the name is not one we generated / it is missing. */
export async function readUploadedIcon(file: string): Promise<{ data: Buffer; type: string } | null> {
  if (!UPLOADED_ICON_NAME.test(file)) return null;
  try {
    const extension = path.extname(file).slice(1) as IconExtension;
    return { data: await readFile(path.join(ICONS_DIR, file)), type: ICON_TYPES[extension] };
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}
