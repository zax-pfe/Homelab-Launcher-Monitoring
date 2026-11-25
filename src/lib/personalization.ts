import personalization from "@/config/personalization.json";

export type Wallpaper = { id: string; name: string; src: string | null };
export type Avatar = { id: string; name: string; src: string };

/** Available wallpapers; the first one is the default. `src: null` = plain desktop color. */
export const WALLPAPERS: readonly Wallpaper[] = personalization.wallpapers;
/** Available avatars; the first one is the default. */
export const AVATARS: readonly Avatar[] = personalization.avatars;

export function getWallpaper(id: string): Wallpaper {
  return WALLPAPERS.find((wallpaper) => wallpaper.id === id) ?? WALLPAPERS[0];
}

export function getAvatar(id: string): Avatar {
  return AVATARS.find((avatar) => avatar.id === id) ?? AVATARS[0];
}
