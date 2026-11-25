"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import DesktopIcon, { type Delta } from "@/components/DesktopIcon/DesktopIcon";
import { getWallpaper } from "@/lib/personalization";
import { setIconPositions, usePreferences, type IconPosition, type IconSize } from "@/lib/preferences";
import type { AppConfig } from "@/types/app";
import styles from "./Desktop.module.scss";

/** Slot occupied by one icon (XP default spacing), per icon size. */
const CELLS: Record<IconSize, { width: number; height: number }> = {
  normal: { width: 75, height: 75 },
  large: { width: 90, height: 92 },
};

type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Box = { left: number; top: number; right: number; bottom: number };
/** Selection rectangle, in viewport coordinates. */
type Marquee = { origin: Point; current: Point; frame: DOMRect };

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function marqueeBox({ origin, current }: Marquee): Box {
  return {
    left: Math.min(origin.x, current.x),
    top: Math.min(origin.y, current.y),
    right: Math.max(origin.x, current.x),
    bottom: Math.max(origin.y, current.y),
  };
}

function intersects(a: Box, b: Box) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

type Props = {
  apps: AppConfig[];
  onLaunch: (app: AppConfig) => void;
};

export default function Desktop({ apps, onLaunch }: Props) {
  const { desktop } = usePreferences();
  const areaRef = useRef<HTMLUListElement>(null);
  const [area, setArea] = useState<Size | null>(null);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [drag, setDrag] = useState<{ ids: readonly string[]; delta: Delta } | null>(null);
  const [marquee, setMarquee] = useState<Marquee | null>(null);

  const cell = CELLS[desktop.iconSize];
  const wallpaper = getWallpaper(desktop.wallpaper);

  // Track the icon area size: positions are relative to it.
  useEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setArea({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Range an icon's top-left corner can move in.
  const free: Size = {
    width: Math.max((area?.width ?? 0) - cell.width, 0),
    height: Math.max((area?.height ?? 0) - cell.height, 0),
  };

  function clampToArea({ x, y }: Point): Point {
    return { x: clamp(x, 0, free.width), y: clamp(y, 0, free.height) };
  }

  /** Position when not being dragged: saved one, or XP-style column layout. */
  function restPosition(app: AppConfig, index: number): Point {
    const saved = desktop.iconPositions[app.id];
    if (saved) return { x: saved.x * free.width, y: saved.y * free.height };

    const rows = Math.max(1, Math.floor((area?.height ?? 0) / cell.height));
    return clampToArea({
      x: Math.floor(index / rows) * cell.width,
      y: (index % rows) * cell.height,
    });
  }

  const restPositions = new Map(apps.map((app, index) => [app.id, restPosition(app, index)]));

  function movedPosition(id: string, delta: Delta): Point {
    const rest = restPositions.get(id) ?? { x: 0, y: 0 };
    return clampToArea({ x: rest.x + delta.dx, y: rest.y + delta.dy });
  }

  /** Dragging a selected icon moves the whole selection; otherwise just that icon. */
  function draggedIds(id: string) {
    return selectedIds.includes(id) ? selectedIds : [id];
  }

  function dropIcons(ids: readonly string[], delta: Delta) {
    const positions: Record<string, IconPosition> = {};
    for (const id of ids) {
      const end = movedPosition(id, delta);
      positions[id] = { x: free.width ? end.x / free.width : 0, y: free.height ? end.y / free.height : 0 };
    }
    setIconPositions(positions);
    setDrag(null);
  }

  // --- Selection rectangle (press on an empty spot and drag) ---

  function startMarquee(event: PointerEvent<HTMLElement>) {
    // Icons stop propagation of their own presses: this is the empty desktop.
    setSelectedIds([]);
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    setMarquee({ origin: point, current: point, frame: event.currentTarget.getBoundingClientRect() });
  }

  function updateMarquee(event: PointerEvent<HTMLElement>) {
    if (!marquee) return;
    const { frame } = marquee;
    const next = {
      ...marquee,
      current: { x: clamp(event.clientX, frame.left, frame.right), y: clamp(event.clientY, frame.top, frame.bottom) },
    };
    setMarquee(next);

    // Select every icon (image or label) the rectangle touches.
    const box = marqueeBox(next);
    const icons = areaRef.current?.querySelectorAll<HTMLElement>("[data-app-id]") ?? [];
    setSelectedIds(
      [...icons]
        .filter((slot) => {
          const icon = slot.firstElementChild?.getBoundingClientRect();
          return icon !== undefined && intersects(box, icon);
        })
        .map((slot) => slot.dataset.appId ?? ""),
    );
  }

  const marqueeStyle = marquee && (() => {
    const box = marqueeBox(marquee);
    return {
      left: box.left - marquee.frame.left,
      top: box.top - marquee.frame.top,
      width: box.right - box.left,
      height: box.bottom - box.top,
    };
  })();

  return (
    <main
      className={styles.desktop}
      style={{ backgroundImage: wallpaper.src ? `url(${wallpaper.src})` : "none" }}
      onPointerDown={startMarquee}
      onPointerMove={updateMarquee}
      onPointerUp={() => setMarquee(null)}
      onPointerCancel={() => setMarquee(null)}
    >
      {/* Hidden until measured, so icons never flash at a wrong position. */}
      <ul ref={areaRef} className={styles.icons} style={{ visibility: area ? "visible" : "hidden" }}>
        {apps.map((app) => {
          const isDragging = drag?.ids.includes(app.id) ?? false;
          const position = drag && isDragging ? movedPosition(app.id, drag.delta) : restPositions.get(app.id);

          return (
            <li
              key={app.id}
              data-app-id={app.id}
              className={isDragging ? `${styles.slot} ${styles.dragging}` : styles.slot}
              style={{
                width: cell.width,
                height: cell.height,
                transform: `translate(${position?.x ?? 0}px, ${position?.y ?? 0}px)`,
              }}
            >
              <DesktopIcon
                app={app}
                size={desktop.iconSize === "large" ? 48 : 32}
                selected={selectedIds.includes(app.id)}
                // Pressing an unselected icon selects only it; pressing a selected one keeps
                // the group (so it can be dragged), and a plain click then narrows it down.
                onPress={() => !selectedIds.includes(app.id) && setSelectedIds([app.id])}
                onTap={() => setSelectedIds([app.id])}
                onOpen={() => onLaunch(app)}
                onDrag={(delta) => setDrag({ ids: draggedIds(app.id), delta })}
                onDragEnd={(delta) => dropIcons(draggedIds(app.id), delta)}
              />
            </li>
          );
        })}
      </ul>

      {marqueeStyle && <div className={styles.marquee} style={marqueeStyle} />}
    </main>
  );
}
