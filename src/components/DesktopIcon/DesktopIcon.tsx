import Image from "next/image";
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { AppConfig } from "@/types/app";
import styles from "./DesktopIcon.module.scss";

export type Delta = { dx: number; dy: number };

/** Pointer travel (px) before a press becomes a drag, so clicks stay clicks. */
const DRAG_THRESHOLD = 4;

type Props = {
  app: AppConfig;
  /** Icon image size in px (32 normal, 48 large). */
  size: number;
  selected: boolean;
  /** Pointer pressed (or keyboard focus) on the icon. */
  onPress: () => void;
  /** Pointer released without dragging. */
  onTap: () => void;
  onOpen: () => void;
  /** Called while dragging with the pointer offset since the press. */
  onDrag: (delta: Delta) => void;
  /** Called once on release, only if the press turned into a drag. */
  onDragEnd: (delta: Delta) => void;
};

export default function DesktopIcon({ app, size, selected, onPress, onTap, onOpen, onDrag, onDragEnd }: Props) {
  const gesture = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);

  function deltaFrom(event: PointerEvent<HTMLButtonElement>): Delta | null {
    const current = gesture.current;
    if (!current) return null;
    return { dx: event.clientX - current.startX, dy: event.clientY - current.startY };
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    // Keep the desktop from clearing the selection / starting a selection rectangle.
    event.stopPropagation();
    onPress();
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { startX: event.clientX, startY: event.clientY, moved: false };
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const delta = deltaFrom(event);
    if (!delta || !gesture.current) return;
    if (!gesture.current.moved && Math.hypot(delta.dx, delta.dy) < DRAG_THRESHOLD) return;
    gesture.current.moved = true;
    onDrag(delta);
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const delta = deltaFrom(event);
    const moved = gesture.current?.moved ?? false;
    gesture.current = null;
    if (delta && moved) onDragEnd(delta);
    else if (delta) onTap();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      onOpen();
    }
  }

  return (
    <button
      type="button"
      className={selected ? `${styles.icon} ${styles.selected}` : styles.icon}
      title={app.description}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onFocus={onPress}
      onDoubleClick={onOpen}
      onKeyDown={handleKeyDown}
    >
      <span
        className={styles.image}
        style={{ "--icon-url": `url(${app.icon})`, width: size, height: size } as CSSProperties}
      >
        <Image src={app.icon} alt="" width={size} height={size} draggable={false} loading="eager" />
      </span>
      <span className={styles.label}>{app.name}</span>
    </button>
  );
}
