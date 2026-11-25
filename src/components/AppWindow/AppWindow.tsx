"use client";

import { useRef, useState, type PointerEvent } from "react";
import Window from "@/components/Window/Window";
import { openInNewTab } from "@/lib/openInNewTab";
import type { AppWindowState, Bounds } from "@/lib/windows";
import styles from "./AppWindow.module.scss";

const MIN_SIZE = { width: 320, height: 200 };
/** Part of the window that must stay on screen so it can always be grabbed back. */
const MIN_VISIBLE = 80;
const TITLE_BAR_HEIGHT = 30;

type Gesture = { kind: "move" | "resize"; startX: number; startY: number; start: Bounds; area: DOMRect };

type Props = {
  state: AppWindowState;
  active: boolean;
  onFocus: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  onBoundsChange: (bounds: Bounds) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** A homelab service displayed inside the desktop, in an iframe. */
export default function AppWindow({
  state,
  active,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onBoundsChange,
}: Props) {
  const { app, maximized, minimized } = state;
  const gesture = useRef<Gesture | null>(null);
  // Bounds while dragging/resizing; committed to the shell on release.
  const [preview, setPreview] = useState<Bounds | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const bounds = preview ?? state.bounds;

  function startGesture(kind: Gesture["kind"], event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || (kind === "move" && maximized)) return;
    // Caption buttons are inside the title bar: let them be clicked.
    if ((event.target as Element).closest("button")) return;
    const area = event.currentTarget.closest("[data-window-area]")?.getBoundingClientRect();
    if (!area) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { kind, startX: event.clientX, startY: event.clientY, start: state.bounds, area };
  }

  function boundsFor(event: PointerEvent<HTMLElement>): Bounds | null {
    const g = gesture.current;
    if (!g) return null;
    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    const { start, area } = g;

    if (g.kind === "move") {
      return {
        ...start,
        x: clamp(start.x + dx, MIN_VISIBLE - start.width, area.width - MIN_VISIBLE),
        y: clamp(start.y + dy, 0, area.height - TITLE_BAR_HEIGHT),
      };
    }
    return {
      ...start,
      width: clamp(start.width + dx, MIN_SIZE.width, Math.max(area.width - start.x, MIN_SIZE.width)),
      height: clamp(start.height + dy, MIN_SIZE.height, Math.max(area.height - start.y, MIN_SIZE.height)),
    };
  }

  const gestureHandlers = {
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const next = boundsFor(event);
      if (next) setPreview(next);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const next = boundsFor(event);
      gesture.current = null;
      setPreview(null);
      if (next) onBoundsChange(next);
    },
    onPointerCancel: () => {
      gesture.current = null;
      setPreview(null);
    },
  };

  const classes = [styles.appWindow, maximized && styles.fill, minimized && styles.minimized]
    .filter(Boolean)
    .join(" ");

  return (
    <Window
      className={classes}
      style={{
        zIndex: state.z,
        ...(!maximized && { left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }),
      }}
      title={app.name}
      icon={app.icon}
      active={active}
      maximized={maximized}
      aria-hidden={minimized}
      inert={minimized}
      onMinimize={onMinimize}
      onMaximize={onToggleMaximize}
      onClose={onClose}
      // Any press on the frame brings the window to the front.
      onPointerDownCapture={onFocus}
      titleBarProps={{
        onPointerDown: (event) => startGesture("move", event),
        onDoubleClick: (event) => {
          if (!(event.target as Element).closest("button")) onToggleMaximize();
        },
        ...gestureHandlers,
      }}
    >
      <div className={styles.toolbar}>
        <span className={styles.addressLabel}>Address</span>
        <span className={styles.address} title={app.url}>
          {app.url}
        </span>
        <button type="button" className={styles.toolButton} onClick={() => setReloadKey((key) => key + 1)}>
          Reload
        </button>
        <button type="button" className={styles.toolButton} onClick={() => openInNewTab(app.url)}>
          Open in new tab
        </button>
      </div>

      <div className={styles.viewport}>
        <iframe
          key={reloadKey}
          className={styles.frame}
          src={app.url}
          title={app.name}
          allow="fullscreen; autoplay; clipboard-read; clipboard-write; picture-in-picture"
          allowFullScreen
        />
        {/* Presses inside an iframe never reach this page: this shield catches them
            to focus an inactive window, and keeps the iframe from stealing a drag. */}
        {(!active || preview) && <div className={styles.shield} onPointerDown={onFocus} />}
      </div>

      <div className={styles.statusBar}>
        <span className={styles.statusText}>
          Blank page or connection refused? The service may block embedding — use “Open in new tab”.
        </span>
        {!maximized && (
          <div
            className={styles.grip}
            aria-hidden="true"
            onPointerDown={(event) => startGesture("resize", event)}
            {...gestureHandlers}
          />
        )}
      </div>
    </Window>
  );
}
