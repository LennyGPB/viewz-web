"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getEventAiStatus,
  getEventCandidates,
  rejectEventCandidate,
  restoreEventCandidate,
  startEventAiScan,
  type AdminEventCandidate,
  type EventAiStatus,
  type EventCandidateStatus,
} from "@/lib/adminApi";
import AdminHeading from "../../AdminHeading";
import AdminIcon from "../../AdminIcon";
import { alertError, badge, btnPrimary, btnSecondary, chip, cx, emptyState, loadingState, surface } from "../../adminUi";
import EventSourcesPanel from "./EventSourcesPanel";
import { safeHttpUrl } from "@/lib/safeUrl";

const FILTERS: { value: EventCandidateStatus | undefined; label: string }[] = [
  { value: "PENDING", label: "À traiter" },
  { value: "PUBLISHED", label: "Publiés" },
  { value: "REJECTED", label: "Rejetés" },
  { value: undefined, label: "Tous" },
];

const TYPE_LABELS: Record<string, string> = {
  COURS_DE_DANSE: "Cours", BATTLE: "Battle", SPECTACLE: "Spectacle", TOURNAGE: "Tournage", SOIREE: "Soirée",
  STAGE: "Stage", WORKSHOP: "Workshop", FESTIVAL: "Festival", CONCERT: "Concert", AUTRE: "Autre",
};
const DAY_NAMES = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

const CONFIDENCE: Record<AdminEventCandidate["confidence"], { label: string; className: string }> = {
  high: { label: "Fiable", className: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" },
  medium: { label: "À vérifier", className: "border-amber-400/30 bg-amber-400/10 text-amber-200" },
  low: { label: "Incertain", className: "border-red-400/30 bg-red-400/10 text-red-300" },
};

// Les dates sont des heures de Paris « AAAA-MM-JJ[THH:mm] » : affichées sans conversion.
const formatDay = (value: string) =>
  new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const scheduleLabel = (c: AdminEventCandidate) => {
  if (c.scheduleType === "RECURRING") {
    return `Tous les ${c.recurrenceDays.map((d) => DAY_NAMES[d]).join(", ")}${c.recurrenceTime ? ` à ${c.recurrenceTime}` : ""}`;
  }
  if (!c.startDate) return "Date inconnue";
  if (c.scheduleType === "RANGE" && c.endDate) return `Du ${formatDay(c.startDate)} au ${formatDay(c.endDate)}`;
  return `${formatDay(c.startDate)}${c.startDate.length > 10 ? ` à ${c.startDate.slice(11, 16)}` : ""}`;
};

const formatDateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export default function EventAiPage() {
  const [status, setStatus] = useState<EventCandidateStatus | undefined>("PENDING");
  const [candidates, setCandidates] = useState<AdminEventCandidate[]>([]);
  const [aiStatus, setAiStatus] = useState<EventAiStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wasRunning = useRef(false);

  const loadCandidates = useCallback(async (filter?: EventCandidateStatus) => {
    setIsLoading(true);
    setError(null);
    try {
      setCandidates(await getEventCandidates(filter));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
      setCandidates([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const next = await getEventAiStatus();
      // Recherche terminée pendant qu'on regardait : on recharge la liste.
      if (wasRunning.current && !next.running) void loadCandidates(status);
      wasRunning.current = next.running;
      setAiStatus(next);
    } catch {
      // Le statut n'est qu'informatif.
    }
  }, [loadCandidates, status]);

  useEffect(() => {
    const timeout = setTimeout(() => void loadCandidates(status), 0);
    return () => clearTimeout(timeout);
  }, [status, loadCandidates]);

  useEffect(() => {
    const timeout = setTimeout(() => void loadStatus(), 0);
    return () => clearTimeout(timeout);
  }, [loadStatus]);

  // Pendant une recherche, on suit son avancement toutes les 10 s.
  useEffect(() => {
    if (!aiStatus?.running) return;
    const interval = setInterval(() => void loadStatus(), 10_000);
    return () => clearInterval(interval);
  }, [aiStatus?.running, loadStatus]);

  const startScan = async () => {
    setIsStarting(true);
    setError(null);
    try {
      await startEventAiScan();
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de lancer la recherche.");
    } finally {
      setIsStarting(false);
    }
  };

  const changeStatus = async (candidate: AdminEventCandidate, action: "reject" | "restore") => {
    setBusyId(candidate.id);
    setError(null);
    try {
      const updated = action === "reject" ? await rejectEventCandidate(candidate.id) : await restoreEventCandidate(candidate.id);
      setCandidates((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)).filter((item) => !status || item.status === status),
      );
      void loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const lastRun = aiStatus?.lastRun;

  return (
    <div>
      <AdminHeading
        title="Propositions IA"
        description="Événements trouvés sur le web par l'IA quand tu lances une recherche. Rien n'apparaît dans l'app tant que tu ne l'as pas vérifié et publié."
        back={{ href: "/admin/events", label: "Événements" }}
        action={
          <button
            type="button"
            className={btnPrimary}
            disabled={isStarting || aiStatus?.running || aiStatus?.configured === false}
            onClick={startScan}
          >
            <AdminIcon name="search" size={16} />
            {aiStatus?.running ? "Recherche en cours..." : isStarting ? "Lancement..." : "Lancer une recherche"}
          </button>
        }
      />

      <div className={cx(surface, "mb-5 flex flex-col gap-1 px-4 py-3 text-sm text-muted")}>
        {aiStatus?.configured === false ? (
          <span className="text-red-300">Clé CLAUDE_API_KEY absente sur le serveur : la recherche est désactivée.</span>
        ) : aiStatus?.running ? (
          <span className="text-amber-200">
            Recherche en cours depuis {lastRun ? formatDateTime(lastRun.startedAt) : "quelques instants"} (compte quelques minutes)...
          </span>
        ) : lastRun ? (
          <span>
            Dernière recherche : {formatDateTime(lastRun.startedAt)}{" "}
            {lastRun.status === "SUCCESS"
              ? `— ${lastRun.added} nouvelle${lastRun.added > 1 ? "s" : ""} proposition${lastRun.added > 1 ? "s" : ""} (${lastRun.found} trouvée${lastRun.found > 1 ? "s" : ""})`
              : `— échec : ${lastRun.error ?? "erreur inconnue"}`}
          </span>
        ) : (
          <span>Aucune recherche pour l&apos;instant.</span>
        )}
      </div>

      <EventSourcesPanel />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button key={filter.label} type="button" className={chip(status === filter.value)} onClick={() => setStatus(filter.value)}>
            {filter.label}
            {filter.value === "PENDING" && aiStatus?.pendingCount ? ` (${aiStatus.pendingCount})` : ""}
          </button>
        ))}
      </div>

      {error && <div className={alertError}>{error}</div>}

      {isLoading ? (
        <div className={loadingState}>Chargement...</div>
      ) : candidates.length === 0 ? (
        <div className={emptyState}>Aucune proposition.</div>
      ) : (
        <div className="flex flex-col gap-3">
          {candidates.map((candidate) => (
            <section key={candidate.id} className={cx(surface, "flex flex-col gap-4 p-4 sm:flex-row sm:p-5")}>
              {candidate.imageUrl && (
                <a href={safeHttpUrl(candidate.imageUrl)} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <img
                    src={candidate.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-40 w-full rounded-lg border border-line object-cover sm:h-32 sm:w-24"
                    onError={(e) => (e.currentTarget.style.display = "none")}
                  />
                </a>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={badge}>{TYPE_LABELS[candidate.eventType] ?? candidate.eventType}</span>
                  <span className={cx(badge, CONFIDENCE[candidate.confidence]?.className)}>{CONFIDENCE[candidate.confidence]?.label}</span>
                  {candidate.status === "PUBLISHED" && <span className={cx(badge, "border-emerald-400/30 text-emerald-200")}>Publié</span>}
                  {candidate.status === "REJECTED" && <span className={cx(badge, "border-red-400/30 text-red-300")}>Rejeté</span>}
                </div>
                <h2 className="mt-2 mb-1 text-base font-semibold text-ink">{candidate.title}</h2>
                <p className="m-0 flex items-center gap-1.5 text-sm text-lavender">
                  <AdminIcon name="calendar" size={14} className="shrink-0" />
                  {scheduleLabel(candidate)}
                </p>
                {candidate.city && (
                  <p className="m-0 mt-0.5 flex items-center gap-1.5 text-sm text-lavender">
                    <AdminIcon name="pin" size={14} className="shrink-0" />
                    {candidate.city}
                  </p>
                )}
                <p className="m-0 mt-0.5 text-sm text-muted">
                  {candidate.price === null ? "Prix inconnu" : candidate.price === 0 ? "Gratuit" : `${candidate.price} €`}
                  {candidate.styles.length > 0 && ` · ${candidate.styles.join(", ")}`}
                </p>
                <p className="mt-2 mb-0 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-muted">{candidate.description}</p>
                {candidate.notes && <p className="mt-2 mb-0 text-xs text-amber-200">À vérifier : {candidate.notes}</p>}
                <a
                  href={safeHttpUrl(candidate.sourceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex max-w-full items-center gap-1.5 truncate text-xs text-brand-light"
                >
                  <AdminIcon name="external" size={13} className="shrink-0" />
                  <span className="truncate">{candidate.sourceUrl}</span>
                </a>

                <div className="mt-4 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                  {candidate.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        className={btnSecondary}
                        disabled={busyId === candidate.id}
                        onClick={() => changeStatus(candidate, "reject")}
                      >
                        <AdminIcon name="close" size={16} />
                        Rejeter
                      </button>
                      <Link href={`/admin/events/ai/${candidate.id}`} className={btnPrimary}>
                        <AdminIcon name="edit" size={16} />
                        Modifier et publier
                      </Link>
                    </>
                  )}
                  {candidate.status === "REJECTED" && (
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={busyId === candidate.id}
                      onClick={() => changeStatus(candidate, "restore")}
                    >
                      Remettre à traiter
                    </button>
                  )}
                  {candidate.status === "PUBLISHED" && candidate.eventId && (
                    <Link href={`/admin/events/${candidate.eventId}/edit`} className={btnSecondary}>
                      Voir l&apos;événement publié
                    </Link>
                  )}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
