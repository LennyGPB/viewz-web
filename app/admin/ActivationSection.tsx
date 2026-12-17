"use client";

import { useEffect, useState } from "react";
import { getAdminActivation, type AdminActivation, type RetentionRate } from "@/lib/adminApi";
import { alertError, cx, surface } from "./adminUi";

const fr = (n: number) => n.toLocaleString("fr-FR");
const pct = (rate: number | null) => (rate === null ? "—" : `${rate.toLocaleString("fr-FR")} %`);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className={cx(surface, "flex flex-col gap-2 p-4 sm:p-5")}>
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <strong className="text-2xl font-bold tabular-nums text-ink sm:text-3xl">{value}</strong>
      {detail && <span className="text-xs text-faint">{detail}</span>}
    </div>
  );
}

function retentionDetail(r: RetentionRate) {
  return r.base > 0 ? `sur ${fr(r.base)} inscrit${r.base > 1 ? "s" : ""}` : "pas encore assez de recul";
}

// Section « Activation » de la vue d'ensemble : est-ce que les nouveaux postent, reviennent, partagent.
export default function ActivationSection() {
  const [data, setData] = useState<AdminActivation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAdminActivation()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."));
  }, []);

  if (error) return <div className={cx(alertError, "mt-8")}>{error}</div>;
  if (!data) return <div className="mt-8 h-64 animate-pulse rounded-xl bg-white/[.04]" />;

  const maxSignups = Math.max(1, ...data.signupsPerWeek.map((w) => w.count));

  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink">Activation</h2>
        <span className="text-xs text-faint">
          {data.trackingSince ? `Activité suivie depuis le ${shortDate(data.trackingSince)}` : "Le suivi d'activité démarre à la prochaine ouverture de l'app"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <Metric
          label="1re vidéo en 7 jours"
          value={pct(data.firstVideo.rate)}
          detail={`${fr(data.firstVideo.postedWithin7Days)} / ${fr(data.firstVideo.cohort)} inscrits (J-37 à J-7)`}
        />
        <Metric label="Rétention J1" value={pct(data.retention.j1.rate)} detail={retentionDetail(data.retention.j1)} />
        <Metric label="Rétention J7" value={pct(data.retention.j7.rate)} detail={retentionDetail(data.retention.j7)} />
        <Metric label="Rétention J30" value={pct(data.retention.j30.rate)} detail={retentionDetail(data.retention.j30)} />
        <Metric label="Actifs aujourd'hui" value={fr(data.active.dau)} detail={`${fr(data.active.wau)} sur 7 j · ${fr(data.active.mau)} sur 30 j`} />
        <Metric label="Vues vidéo (7 j)" value={fr(data.videoViews.last7Days)} detail={`${fr(data.videoViews.videos)} vidéos · ${fr(data.videoViews.viewers)} spectateurs`} />
        <Metric label="Cartes danseur" value={fr(data.cards.total)} detail={`+${fr(data.cards.last7Days)} ces 7 derniers jours`} />
        <Metric label="Ont déjà posté" value={fr(data.firstVideo.postedEver)} detail="parmi les inscrits J-37 à J-7" />
      </div>

      <div className={cx(surface, "mt-4 p-4 sm:p-5")}>
        <span className="text-[13px] font-medium text-muted">Inscriptions par semaine</span>
        <div className="mt-4 flex h-36 items-end gap-2 sm:gap-3">
          {data.signupsPerWeek.map((week) => (
            <div key={week.week} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-xs font-semibold tabular-nums text-ink">{fr(week.count)}</span>
              <div
                className="w-full max-w-12 rounded-t-md bg-accent"
                style={{ height: `${Math.max(4, (week.count / maxSignups) * 100)}%` }}
                title={`Semaine du ${shortDate(week.week)} : ${week.count} inscriptions`}
              />
              <span className="text-[11px] text-faint">{shortDate(week.week)}</span>
            </div>
          ))}
          {data.signupsPerWeek.length === 0 && <span className="text-sm text-muted">Aucune inscription ces 8 dernières semaines.</span>}
        </div>
      </div>
    </section>
  );
}
