// Browser full screen (Fullscreen API) as an external store for useSyncExternalStore.
// On the server, and where the API is missing (iPhone Safari), it reports "unsupported".

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

const isFullscreen = () => document.fullscreenElement !== null;
const isSupported = () => document.fullscreenEnabled === true;
const serverValue = () => false;

export function useFullscreen() {
  return {
    supported: useSyncExternalStore(subscribe, isSupported, serverValue),
    active: useSyncExternalStore(subscribe, isFullscreen, serverValue),
  };
}

export function toggleFullscreen() {
  const request = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  // Refused (e.g. blocked by the browser): nothing to do, the button state follows the real one.
  request.catch(() => {});
}
