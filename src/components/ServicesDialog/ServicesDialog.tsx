"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { saveCatalog } from "@/app/actions";
import IconPicker from "@/components/IconPicker/IconPicker";
import Window from "@/components/Window/Window";
import galleryIcons from "@/config/icon-gallery.json";
import { LIMITS, uniqueId, validateApp } from "@/lib/catalog";
import controls from "@/styles/controls.module.scss";
import type { AppConfig, OpenMode } from "@/types/app";
import styles from "./ServicesDialog.module.scss";

type Props = {
  /** Catalog as saved on the server. */
  catalog: AppConfig[];
  uploadedIcons: string[];
  onClose: () => void;
};

type Message = { kind: "error" | "info"; text: string };

const NEW_SERVICE: Omit<AppConfig, "id" | "category"> = {
  name: "New Service",
  description: "",
  url: "https://",
  icon: "/icons/gallery/globe.png",
  desktop: true,
  startMenu: true,
  enabled: true,
  openMode: "tab",
};

/**
 * XP "Add or Remove Programs": edits the service catalog. Changes are kept in a
 * draft until OK / Apply, which save the whole catalog on the server.
 */
export default function ServicesDialog({ catalog, uploadedIcons, onClose }: Props) {
  const [draft, setDraft] = useState<AppConfig[]>(catalog);
  const [selectedId, setSelectedId] = useState<string | null>(catalog[0]?.id ?? null);
  const [message, setMessage] = useState<Message | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, startSaving] = useTransition();
  const fieldId = useId();

  const savedIds = new Set(catalog.map((app) => app.id));
  const selected = draft.find((app) => app.id === selectedId) ?? null;
  const errors = new Map(draft.map((app) => [app.id, validateApp(app)]));
  const firstInvalid = draft.find((app) => errors.get(app.id));
  const dirty = JSON.stringify(draft) !== JSON.stringify(catalog);
  const categories = [...new Set(draft.map((app) => app.category).filter(Boolean))];

  function confirmDiscard() {
    return !dirty || window.confirm("Discard the changes you made to the programs list?");
  }

  function cancel() {
    if (confirmDiscard()) onClose();
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // The icon picker handles its own Escape.
      if (event.key === "Escape" && !pickerOpen && confirmDiscard()) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  // --- Editing the draft ---

  function update(patch: Partial<AppConfig>) {
    if (!selected) return;
    let next = { ...selected, ...patch };
    // Services never saved yet take their identifier from their name (it is used
    // by preferences — icon positions, favorites — so it is frozen once saved).
    if (patch.name !== undefined && !savedIds.has(selected.id)) {
      const taken = new Set([...savedIds, ...draft.filter((app) => app !== selected).map((app) => app.id)]);
      next = { ...next, id: uniqueId(patch.name, taken) };
    }
    setDraft(draft.map((app) => (app === selected ? next : app)));
    setSelectedId(next.id);
    setMessage(null);
  }

  function addService() {
    const taken = new Set([...savedIds, ...draft.map((app) => app.id)]);
    const app: AppConfig = {
      ...NEW_SERVICE,
      id: uniqueId(NEW_SERVICE.name, taken),
      category: selected?.category ?? categories[0] ?? "Services",
    };
    setDraft([...draft, app]);
    setSelectedId(app.id);
    setMessage(null);
  }

  function removeService() {
    if (!selected || !window.confirm(`Remove "${selected.name}" from the programs list?`)) return;
    const index = draft.indexOf(selected);
    const rest = draft.filter((app) => app !== selected);
    setDraft(rest);
    setSelectedId(rest[Math.min(index, rest.length - 1)]?.id ?? null);
    setMessage(null);
  }

  /** Order matters: desktop default layout, Start menu and All Programs follow it. */
  function moveService(offset: -1 | 1) {
    if (!selected) return;
    const index = draft.indexOf(selected);
    const target = index + offset;
    if (target < 0 || target >= draft.length) return;
    const reordered = [...draft];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setDraft(reordered);
  }

  // --- Saving ---

  function save(closeAfter: boolean) {
    if (!dirty) {
      if (closeAfter) onClose();
      return;
    }
    setMessage(null);
    startSaving(async () => {
      const result = await saveCatalog(draft);
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error });
        return;
      }
      if (closeAfter) {
        onClose();
        return;
      }
      setDraft(result.apps);
      setMessage({ kind: "info", text: "Changes saved." });
    });
  }

  const selectedError = selected ? errors.get(selected.id) : null;
  const status: Message | null =
    message ??
    (firstInvalid ? { kind: "error", text: `${firstInvalid.name || "A program"}: ${errors.get(firstInvalid.id)}` } : null) ??
    (dirty ? { kind: "info", text: "You have unsaved changes." } : null);

  return (
    <div className={styles.overlay}>
      <Window
        className={styles.window}
        title="Add or Remove Programs"
        icon="/icons/system/add-remove-programs.png"
        aria-modal="true"
        onClose={cancel}
      >
        <div className={styles.content}>
          <div className={styles.main}>
            {/* --- Programs list --- */}
            <div className={styles.listPane}>
              <span className={styles.caption}>Currently installed programs:</span>
              <ul className={styles.list} role="listbox" aria-label="Programs">
                {draft.map((app) => {
                  const isSelected = app.id === selectedId;
                  return (
                    <li key={app.id} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        className={isSelected ? `${styles.item} ${styles.itemSelected}` : styles.item}
                        onClick={() => setSelectedId(app.id)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={app.icon} alt="" width={32} height={32} />
                        <span className={styles.itemText}>
                          <span className={errors.get(app.id) ? styles.itemInvalid : styles.itemName}>
                            {app.name || "(no name)"}
                          </span>
                          <span className={styles.itemMeta}>
                            {app.category}
                            {!app.enabled && " · disabled"}
                            {!savedIds.has(app.id) && " · new"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className={styles.listButtons}>
                <button type="button" className={controls.button} onClick={addService}>
                  Add New
                </button>
                <button type="button" className={controls.button} disabled={!selected} onClick={removeService}>
                  Remove
                </button>
                <button
                  type="button"
                  className={controls.button}
                  disabled={!selected || draft[0] === selected}
                  onClick={() => moveService(-1)}
                >
                  Move Up
                </button>
                <button
                  type="button"
                  className={controls.button}
                  disabled={!selected || draft.at(-1) === selected}
                  onClick={() => moveService(1)}
                >
                  Move Down
                </button>
              </div>
            </div>

            {/* --- Selected program --- */}
            <div className={styles.details}>
              {selected ? (
                <>
                  <fieldset className={controls.group}>
                    <legend>Program</legend>
                    <div className={styles.iconRow}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className={styles.iconPreview} src={selected.icon} alt="" width={48} height={48} />
                      <button type="button" className={controls.button} onClick={() => setPickerOpen(true)}>
                        Change Icon…
                      </button>
                    </div>
                    <div className={styles.form}>
                      <label htmlFor={`${fieldId}-name`}>Name:</label>
                      <input
                        id={`${fieldId}-name`}
                        className={controls.input}
                        value={selected.name}
                        maxLength={LIMITS.name}
                        onChange={(event) => update({ name: event.target.value })}
                      />
                      <label htmlFor={`${fieldId}-description`}>Description:</label>
                      <input
                        id={`${fieldId}-description`}
                        className={controls.input}
                        value={selected.description}
                        maxLength={LIMITS.description}
                        onChange={(event) => update({ description: event.target.value })}
                      />
                      <label htmlFor={`${fieldId}-url`}>Address:</label>
                      <input
                        id={`${fieldId}-url`}
                        className={controls.input}
                        type="url"
                        value={selected.url}
                        maxLength={LIMITS.url}
                        placeholder="https://service.homelab.lan"
                        spellCheck={false}
                        onChange={(event) => update({ url: event.target.value })}
                      />
                      <label htmlFor={`${fieldId}-category`}>Category:</label>
                      <input
                        id={`${fieldId}-category`}
                        className={controls.input}
                        list={`${fieldId}-categories`}
                        value={selected.category}
                        maxLength={LIMITS.category}
                        onChange={(event) => update({ category: event.target.value })}
                      />
                      <datalist id={`${fieldId}-categories`}>
                        {categories.map((category) => (
                          <option key={category} value={category} />
                        ))}
                      </datalist>
                    </div>
                  </fieldset>

                  <fieldset className={controls.group}>
                    <legend>Options</legend>
                    <label className={controls.checkbox}>
                      <input
                        type="checkbox"
                        checked={selected.enabled}
                        onChange={(event) => update({ enabled: event.target.checked })}
                      />
                      Enabled
                    </label>
                    <label className={controls.checkbox}>
                      <input
                        type="checkbox"
                        checked={selected.desktop}
                        onChange={(event) => update({ desktop: event.target.checked })}
                      />
                      Show on the desktop
                    </label>
                    <label className={controls.checkbox}>
                      <input
                        type="checkbox"
                        checked={selected.startMenu}
                        onChange={(event) => update({ startMenu: event.target.checked })}
                      />
                      Show in the Start menu
                    </label>
                    <div className={styles.openMode} role="radiogroup" aria-label="Open">
                      <span>Open:</span>
                      {(
                        [
                          ["window", "In a window on the desktop"],
                          ["tab", "In a new browser tab"],
                        ] as [OpenMode, string][]
                      ).map(([mode, label]) => (
                        <label key={mode} className={controls.checkbox}>
                          <input
                            type="radio"
                            name={`${fieldId}-open-mode`}
                            checked={selected.openMode === mode}
                            onChange={() => update({ openMode: mode })}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  {selectedError && (
                    <p className={styles.fieldError} role="alert">
                      {selectedError}
                    </p>
                  )}
                </>
              ) : (
                <p className={styles.empty}>No program selected. Click “Add New” to add a service.</p>
              )}
            </div>
          </div>

          <div className={styles.footer}>
            <span className={status?.kind === "error" ? styles.statusError : styles.status}>{status?.text}</span>
            <button
              type="button"
              className={controls.button}
              disabled={saving || Boolean(firstInvalid)}
              onClick={() => save(true)}
            >
              OK
            </button>
            <button type="button" className={controls.button} disabled={saving} onClick={cancel}>
              Cancel
            </button>
            <button
              type="button"
              className={controls.button}
              disabled={saving || !dirty || Boolean(firstInvalid)}
              onClick={() => save(false)}
            >
              {saving ? "Saving…" : "Apply"}
            </button>
          </div>
        </div>
      </Window>

      {pickerOpen && selected && (
        <IconPicker
          icons={[...galleryIcons, ...uploadedIcons]}
          value={selected.icon}
          onSelect={(icon) => {
            update({ icon });
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
