"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createEventSource,
  deleteEventSource,
  getEventSources,
  updateEventSource,
  type AdminEventSource,
  type EventSourceType,
} from "@/lib/adminApi";
import AdminIcon from "../../AdminIcon";
import { btnSecondary, card, chip, cx, hint, iconBtnDanger, input } from "../../adminUi";

const TYPE_LABELS: Record<EventSourceType, string> = { WEBSITE: "Site", SEARCH: "Recherche" };

// Sites et recherches que l'IA consulte en priorité à chaque passage.
export default function EventSourcesPanel() {
  const [sources, setSources] = useState<AdminEventSource[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<EventSourceType>("WEBSITE");
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getEventSources()
      .then(setSources)
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement des sources impossible."));
  }, []);

  const addSource = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const created = await createEventSource({ type, value: value.trim(), label: label.trim() || undefined });
      setSources((current) => [...current, created]);
      setValue("");
      setLabel("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ajout impossible.");
    } finally {
      setIsSaving(false);
    }
  };

  const toggle = async (source: AdminEventSource) => {
    try {
      const updated = await updateEventSource(source.id, !source.active);
      setSources((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
    }
  };

  const remove = async (source: AdminEventSource) => {
    try {
      await deleteEventSource(source.id);
      setSources((current) => current.filter((item) => item.id !== source.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  const activeCount = sources.filter((s) => s.active).length;

  return (
    <section className={cx(card, "mb-6")}>
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent p-0 text-left"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
      >
        <span>
          <span className="block text-sm font-semibold text-ink">Sources suivies</span>
          <span className={hint}>
            {activeCount} source{activeCount > 1 ? "s" : ""} active{activeCount > 1 ? "s" : ""}. L&apos;IA les consulte en priorité, puis cherche librement sur le web.
          </span>
        </span>
        <AdminIcon name="chevronRight" size={18} className={cx("shrink-0 text-muted transition-transform", isOpen && "rotate-90")} />
      </button>

      {isOpen && (
        <div className="mt-5 flex flex-col gap-4">
          {error && <p className="m-0 text-sm text-red-300">{error}</p>}

          {sources.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {sources.map((source) => (
                <li key={source.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 cursor-pointer accent-accent"
                    checked={source.active}
                    onChange={() => toggle(source)}
                    aria-label="Active"
                  />
                  <span className="shrink-0 text-xs text-faint">{TYPE_LABELS[source.type]}</span>
                  <span className={cx("min-w-0 flex-1 truncate text-sm", source.active ? "text-ink" : "text-faint line-through")}>
                    {source.label ? `${source.label} — ` : ""}
                    {source.value}
                  </span>
                  <button type="button" className={iconBtnDanger} onClick={() => remove(source)} aria-label="Supprimer">
                    <AdminIcon name="trash" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="flex flex-col gap-3" onSubmit={addSource}>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(type === "WEBSITE")} onClick={() => setType("WEBSITE")}>Site web</button>
              <button type="button" className={chip(type === "SEARCH")} onClick={() => setType("SEARCH")}>Recherche</button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className={input}
                required
                maxLength={500}
                type={type === "WEBSITE" ? "url" : "text"}
                placeholder={type === "WEBSITE" ? "https://agenda-de-la-salle.fr/evenements" : "soirées bachata Lyon"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              <input
                className={cx(input, "sm:max-w-[220px]")}
                maxLength={100}
                placeholder="Nom (optionnel)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <button type="submit" className={btnSecondary} disabled={isSaving}>
                <AdminIcon name="plus" size={16} />
                Ajouter
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
