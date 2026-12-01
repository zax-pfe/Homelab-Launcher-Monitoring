"use server";

// Server Actions used by the "Add or Remove Programs" dialog.
// No authentication on purpose: the desktop is only reachable on the local
// network. Every input is still validated, since these endpoints accept any POST.

import { refresh } from "next/cache";
import { validateCatalog } from "@/lib/catalog";
import { saveUploadedIcon, writeCatalog, type IconExtension } from "@/lib/catalog-store";
import type { AppConfig } from "@/types/app";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const MAX_ICON_BYTES = 512 * 1024;

/** Replaces the whole catalog, then refreshes the page data. Returns the catalog as saved. */
export async function saveCatalog(entries: unknown): Promise<ActionResult<{ apps: AppConfig[] }>> {
  const result = validateCatalog(entries);
  if (!result.ok) return result;
  await writeCatalog(result.apps);
  refresh();
  return { ok: true, apps: result.apps };
}

/** Recognizes the image type from the file content (not from its name or the browser's claim). */
function detectImageType(bytes: Uint8Array): IconExtension | null {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "png";
  if (starts(0xff, 0xd8, 0xff)) return "jpg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

/** Stores an uploaded icon (PNG, JPG, GIF or WebP, max 512 KB) and returns its URL. */
export async function uploadIcon(formData: FormData): Promise<ActionResult<{ url: string }>> {
  const file = formData.get("icon");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "No file received." };
  if (file.size > MAX_ICON_BYTES) return { ok: false, error: "The image is too large (512 KB maximum)." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = detectImageType(bytes);
  if (!extension) return { ok: false, error: "Unsupported image: use PNG, JPG, GIF or WebP." };

  const url = await saveUploadedIcon(bytes, extension);
  refresh();
  return { ok: true, url };
}
