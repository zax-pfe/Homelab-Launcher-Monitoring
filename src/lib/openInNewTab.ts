/** Opens a service in a new browser tab, without giving it access to this page. */
export function openInNewTab(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}
