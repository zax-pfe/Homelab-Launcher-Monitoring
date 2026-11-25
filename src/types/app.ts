/** "window": opens inside the desktop (iframe). "tab": opens a new browser tab. */
export type OpenMode = "window" | "tab";

export type AppConfig = {
  /** Unique identifier. */
  id: string;
  /** Displayed name. */
  name: string;
  /** Short description (tooltip). */
  description: string;
  /** Service URL, opened in a new tab. */
  url: string;
  /** Icon path under /public. */
  icon: string;
  /** Category used to group apps in the Start Menu. */
  category: string;
  /** Shown on the desktop. */
  desktop: boolean;
  /** Shown in the Start Menu. */
  startMenu: boolean;
  /** Disabled apps are hidden everywhere. */
  enabled: boolean;
  /** How the app opens. Optional in apps.json, defaults to "tab". */
  openMode: OpenMode;
};
