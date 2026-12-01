// Extracts the icons and UI sprites the app uses from the raw Windows XP asset
// pack (public/Assets) into public/icons and public/ui, lists the wallpapers
// (public/Assets/Wallpapers) and avatars (public/avatars) in
// src/config/personalization.json, and the "Change Icon" gallery in
// src/config/icon-gallery.json.
//
//   npm run assets
//
// To use another icon: find its column/row on Icons/WinIcons_<size>.png
// (cells are <size> px squares, counted from 0) and add a line to ICONS.

import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";

const PACK = "public/Assets";
const OUT = "public";

/** [output path, sheet size, column, row] */
const ICONS = [
  // Services (48 px, scaled down by the browser where needed)
  ["icons/services/immich.png", 48, 7, 16],
  ["icons/services/jellyfin.png", 48, 10, 16],
  ["icons/services/grafana.png", 48, 18, 0],
  ["icons/services/prometheus.png", 48, 17, 0],
  // Start Menu system shortcuts and footer (32 px)
  ["icons/system/user-accounts.png", 32, 5, 0],
  ["icons/system/display.png", 32, 7, 0],
  ["icons/system/taskbar.png", 32, 21, 9],
  ["icons/system/arrange.png", 32, 0, 11],
  ["icons/system/log-off.png", 32, 11, 10],
  ["icons/system/turn-off.png", 32, 20, 8],
  ["icons/system/add-remove-programs.png", 32, 10, 0],
  // Small icons (16 px)
  ["icons/system/folder.png", 16, 12, 9],
  ["icons/system/volume.png", 16, 22, 0],
  ["icons/system/fullscreen.png", 16, 7, 19],
];

/** Icons offered in the "Change Icon" gallery when editing a service: [name, column, row] on the 48 px sheet. */
const GALLERY = [
  ["globe", 0, 0], ["users", 4, 0], ["display", 6, 0], ["programs", 9, 0],
  ["calendar", 0, 1], ["internet", 2, 1], ["music", 4, 1], ["chat", 9, 1],
  ["cd-music", 5, 2], ["computer", 1, 3], ["media-player", 4, 3], ["hard-drive", 8, 3],
  ["floppy", 3, 4], ["camera", 6, 4], ["phone", 8, 4], ["printer", 9, 4],
  ["scanner", 0, 5], ["camcorder", 4, 5], ["key", 3, 6], ["clock", 9, 6],
  ["folder", 0, 8], ["recycle-bin", 9, 9], ["network-computer", 14, 0],
  ["settings", 13, 1], ["workstation", 10, 2], ["storage", 17, 3],
  ["star", 13, 5], ["search", 16, 5], ["network", 13, 7], ["browser", 14, 7],
  ["lock", 0, 11], ["power", 6, 11], ["video", 3, 16], ["music-file", 5, 16],
  ["mail", 3, 17], ["download", 1, 18], ["home", 6, 19],
  ["help", 8, 19], ["chip", 9, 19], ["nas", 4, 15], ["remote", 14, 14],
  ["notes", 18, 12], ["windows", 15, 10], ["info", 12, 19],
];
const ICON_GALLERY = "src/config/icon-gallery.json";

const UI_THEME = `${PACK}/Frame/UI Theme.png`;
const CAPTION_SIZE = 21;
/** Caption button states kept from the sheet, top to bottom: normal, hover, pressed, (unused), inactive. */
const CAPTION_ROWS = 5;

/** [output path, source rectangles stacked vertically into one sprite strip] */
const UI_SPRITES = [
  // Start button: normal, hover, pressed (97×31 each).
  ["ui/start-button.png", [[497, 37, 97, 31], [497, 70, 97, 31], [497, 103, 97, 31]]],
  ["ui/start-flag.png", [[599, 37, 20, 18]]],
  ["ui/arrow.png", [[626, 37, 16, 24]]],
  // Caption buttons: one strip per button.
  ...[
    ["minimize", 375],
    ["maximize", 399],
    ["restore", 423],
    ["close", 447],
  ].map(([name, x]) => [`ui/caption-${name}.png`, [[x, 236, CAPTION_SIZE, CAPTION_SIZE * CAPTION_ROWS]]]),
];

const LOGO = `${PACK}/Logo/ee826d0670ddf680e362b4336d2e3ae5.png`;
/** Flag part of the Windows XP logo, and the "™" mark next to it (erased). */
const LOGO_FLAG = { left: 370, top: 0, width: 470, height: 400 };
const LOGO_TRADEMARK = { left: 752, top: 362, width: 40, height: 26 };

async function save(image, path) {
  await mkdir(dirname(`${OUT}/${path}`), { recursive: true });
  await image.png({ compressionLevel: 9 }).toFile(`${OUT}/${path}`);
  console.log(`✓ ${path}`);
}

async function extractIcon([path, size, column, row]) {
  const sheet = `${PACK}/Icons/WinIcons_${size}.png`;
  await save(sharp(sheet).extract({ left: column * size, top: row * size, width: size, height: size }), path);
}

async function extractStrip([path, rects]) {
  const width = Math.max(...rects.map(([, , w]) => w));
  const height = rects.reduce((sum, [, , , h]) => sum + h, 0);
  let top = 0;
  const layers = [];
  for (const [left, y, w, h] of rects) {
    layers.push({ input: await sharp(UI_THEME).extract({ left, top: y, width: w, height: h }).toBuffer(), left: 0, top });
    top += h;
  }
  const strip = sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers);
  await save(strip, path);
}

async function extractFlag(path, size, padding) {
  const eraser = await sharp({
    create: { width: LOGO_TRADEMARK.width, height: LOGO_TRADEMARK.height, channels: 4, background: "#000" },
  })
    .png()
    .toBuffer();
  const cropped = await sharp(LOGO)
    .extract(LOGO_FLAG)
    .composite([
      { input: eraser, left: LOGO_TRADEMARK.left - LOGO_FLAG.left, top: LOGO_TRADEMARK.top - LOGO_FLAG.top, blend: "dest-out" },
    ])
    .png()
    .toBuffer();
  const flag = await sharp(cropped).trim().toBuffer();
  const inner = size - 2 * padding;
  const resized = await sharp(flag).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await save(sharp(resized).extend({ top: padding, bottom: padding, left: padding, right: padding, background: { r: 0, g: 0, b: 0, alpha: 0 } }), path);
}

const PERSONALIZATION = "src/config/personalization.json";
const IMAGE_FILE = /\.(png|jpe?g|gif|webp)$/i;

/**
 * Lists the images of a folder as { id, name, src }, sorted by name with the
 * default one first. The id and name come from the file name ("palm-trees.png"
 * → "palm-trees", "Palm trees").
 */
async function listImages(dir, urlPrefix, defaultId) {
  const files = (await readdir(dir)).filter((file) => IMAGE_FILE.test(file));
  return files
    .map((file) => {
      const base = file.replace(/\.[^.]+$/, "");
      const name = base.replace(/[_-]+/g, " ");
      return {
        id: base.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: name.charAt(0).toUpperCase() + name.slice(1),
        src: `${urlPrefix}/${file}`,
      };
    })
    .sort((a, b) => (a.id === defaultId ? -1 : b.id === defaultId ? 1 : a.name.localeCompare(b.name)));
}

/** Rewrites the wallpaper and avatar lists of personalization.json from the folders. */
async function listPersonalization() {
  const wallpapers = await listImages(`${PACK}/Wallpapers`, "/Assets/Wallpapers", "bliss");
  const avatars = await listImages(`${OUT}/avatars`, "/avatars", "duck");
  const config = {
    wallpapers: [...wallpapers, { id: "none", name: "(None)", src: null }],
    avatars,
  };
  await writeFile(PERSONALIZATION, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`✓ ${PERSONALIZATION}: ${wallpapers.length} wallpapers, ${avatars.length} avatars`);
}

await listPersonalization();
for (const icon of ICONS) await extractIcon(icon);
for (const [name, column, row] of GALLERY) await extractIcon([`icons/gallery/${name}.png`, 48, column, row]);

// Gallery list: the service icons first, then the extra gallery icons.
const galleryIcons = [
  ...ICONS.filter(([path]) => path.startsWith("icons/services/")).map(([path]) => `/${path}`),
  ...GALLERY.map(([name]) => `/icons/gallery/${name}.png`),
];
await writeFile(ICON_GALLERY, `${JSON.stringify(galleryIcons, null, 2)}\n`);
console.log(`✓ ${ICON_GALLERY}: ${galleryIcons.length} icons`);
for (const sprite of UI_SPRITES) await extractStrip(sprite);
// Welcome screen logo + app icons (browser tab, PWA).
await extractFlag("ui/xp-flag.png", 160, 0);
await extractFlag("icons/app-icon.png", 512, 48);
