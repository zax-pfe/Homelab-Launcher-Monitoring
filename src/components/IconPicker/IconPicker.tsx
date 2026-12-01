"use client";

import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { uploadIcon } from "@/app/actions";
import Window from "@/components/Window/Window";
import controls from "@/styles/controls.module.scss";
import styles from "./IconPicker.module.scss";

type Props = {
  /** Gallery icons followed by the uploaded ones. */
  icons: readonly string[];
  value: string;
  onSelect: (icon: string) => void;
  onClose: () => void;
};

/** XP "Change Icon" dialog: pick an icon from the gallery or upload one. */
export default function IconPicker({ icons, value, onSelect, onClose }: Props) {
  const [choice, setChoice] = useState(value);
  // Uploaded during this session: shown right away, before the page data refreshes.
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, startUpload] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const all = [...new Set([...icons, ...uploaded, value])];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    const data = new FormData();
    data.append("icon", file);
    startUpload(async () => {
      const result = await uploadIcon(data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setUploaded((list) => [...list, result.url]);
      setChoice(result.url);
    });
  }

  return (
    <div className={styles.overlay}>
      <Window className={styles.window} title="Change Icon" aria-modal="true" onClose={onClose}>
        <div className={styles.content}>
          <p className={styles.hint}>Select an icon from the list below, or browse for your own image.</p>
          <ul className={styles.grid} role="listbox" aria-label="Icons">
            {all.map((icon) => (
              <li key={icon} role="option" aria-selected={icon === choice}>
                <button
                  type="button"
                  className={icon === choice ? `${styles.icon} ${styles.selected}` : styles.icon}
                  onClick={() => setChoice(icon)}
                  onDoubleClick={() => onSelect(icon)}
                >
                  {/* Plain <img>: uploaded icons and web addresses are not known at build time. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} alt="" width={32} height={32} />
                </button>
              </li>
            ))}
          </ul>

          <div className={styles.actions}>
            <button
              type="button"
              className={controls.button}
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            >
              {uploading ? "Uploading…" : "Browse…"}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className={controls.visuallyHidden}
              tabIndex={-1}
              onChange={handleFile}
            />
            <span className={styles.error} role="alert">
              {error}
            </span>
            <button type="button" className={controls.button} onClick={() => onSelect(choice)}>
              OK
            </button>
            <button type="button" className={controls.button} onClick={onClose}>
              Cancel
            </button>
          </div>
          <p className={styles.note}>PNG, JPG, GIF or WebP, 512 KB max. Square images of 48×48 px look best.</p>
        </div>
      </Window>
    </div>
  );
}
