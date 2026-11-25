"use client";

import { useSyncExternalStore } from "react";

function subscribe(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}

const getTime = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const getDate = () =>
  new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
// Time is only known in the browser: render nothing on the server to avoid a hydration mismatch.
const getServerValue = () => "";

export default function Clock({ className }: { className?: string }) {
  const time = useSyncExternalStore(subscribe, getTime, getServerValue);
  const date = useSyncExternalStore(subscribe, getDate, getServerValue);

  return (
    <time className={className} title={date}>
      {time}
    </time>
  );
}
