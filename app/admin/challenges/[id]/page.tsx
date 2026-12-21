"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useState } from "react";
import {
  deleteAdminChallenge, getAdminBadges, getAdminChallenge, removeAdminChallengeWinner, setAdminChallengeWinner, updateAdminChallenge,
  type AdminBadge, type AdminChallengeDetail, type AdminChallengeEntry,
} from "@/lib/adminApi";
import AdminHeading from "../../AdminHeading";
import AdminIcon from "../../AdminIcon";
import AdminModal from "../../AdminModal";
import BadgeIcon from "../../BadgeIcon";
import {
  alertError, btnDanger, btnPrimary, btnSecondary, card, cx, emptyState, field, hint, label, loadingState, select, surface,
} from "../../adminUi";
import ChallengeStatus, { isOver } from "../ChallengeStatus";

type Dialog = { type: "winner"; entry: AdminChallengeEntry } | { type: "removeWinner" } | { type: "end" } | { type: "delete" };

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

export default function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [challenge, setChallenge] = useState<AdminChallengeDetail | null>(null);
  const [badges, setBadges] = useState<AdminBadge[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [badgeId, setBadgeId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([getAdminChallenge(id), getAdminBadges()])
      .then(([detail, allBadges]) => {
        setChallenge(detail);
        // Badges « attribués à la main » : les autres dépendent d'un compteur.
        setBadges(allBadges.filter((item) => !item.criterion));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."));
  }, [id]);

  const open = (next: Dialog) => {
    setDialogError(null);
    setBadgeId("");
    setDialog(next);
  };
  const close = useCallback(() => { if (!isSubmitting) setDialog(null); }, [isSubmitting]);

  if (error) return <div className={alertError}>{error}</div>;
  if (!challenge) return <div className={loadingState}>Chargement...</div>;

  const confirm = async () => {
    if (!dialog) return;
    setIsSubmitting(true);
    setDialogError(null);
    try {
      if (dialog.type === "delete") {
        await deleteAdminChallenge(id);
        router.push("/admin/challenges");
        return;
      }
      setChallenge(
        dialog.type === "winner" ? await setAdminChallengeWinner(id, dialog.entry.user.id, badgeId || undefined)
          : dialog.type === "removeWinner" ? await removeAdminChallengeWinner(id)
            : await updateAdminChallenge(id, { endsAt: new Date().toISOString() }),
      );
      setDialog(null);
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const over = isOver(challenge);
  const likes = challenge.entries.reduce((sum, entry) => sum + entry.likes, 0);
  const views = challenge.entries.reduce((sum, entry) => sum + entry.views, 0);
  const content = dialog && {
    winner: {
      title: dialog.type === "winner" ? `Désigner @${dialog.entry.user.username} gagnant ?` : "",
      text: `Une notif part avec le nom du challenge.${challenge.winner ? ` @${challenge.winner.username} ne sera plus gagnant.` : ""}${over ? "" : " Le challenge est encore en cours."}`,
      action: "Désigner et prévenir",
    },
    removeWinner: {
      title: "Retirer le gagnant ?",
      text: challenge.winnerBadge ? `Le badge « ${challenge.winnerBadge.name} » lui sera repris.` : "Tu pourras en désigner un autre.",
      action: "Retirer",
    },
    end: { title: "Terminer maintenant ?", text: "Le challenge disparaît tout de suite de la home et de la Scène.", action: "Terminer" },
    delete: { title: "Supprimer ce challenge ?", text: "Les vidéos restent sur les profils, sans le tag du challenge. Cette action est définitive.", action: "Supprimer" },
  }[dialog.type];

  return (
    <div>
      <AdminHeading
        title={challenge.title}
        description={challenge.description}
        back={{ href: "/admin/challenges", label: "Challenges" }}
        action={
          <>
            <Link href={`/admin/challenges/${id}/edit`} className={btnSecondary}><AdminIcon name="edit" size={15} />Modifier</Link>
            {!over && <button type="button" className={btnSecondary} onClick={() => open({ type: "end" })}>Terminer</button>}
            <button type="button" className={btnDanger} onClick={() => open({ type: "delete" })}>Supprimer</button>
          </>
        }
      />

      <div className="mb-5"><ChallengeStatus challenge={challenge} /></div>

      <div className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-4">
        {[["Participants", challenge.participants], ["Likes", likes], ["Vues", views]].map(([name, value]) => (
          <div key={name} className={card}>
            <p className="m-0 text-2xl font-bold text-ink">{value}</p>
            <p className="m-0 mt-1 text-[13px] text-muted">{name}</p>
          </div>
        ))}
      </div>

      {challenge.winner && (
        <section className={cx(surface, "mb-5 flex items-center gap-3.5 border-accent/50 bg-accent/10 p-4")}>
          {challenge.winnerBadge ? <BadgeIcon icon={challenge.winnerBadge.icon} rarity={challenge.winnerBadge.rarity} /> : <span className="text-2xl">🏆</span>}
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold text-ink">@{challenge.winner.username} a gagné</p>
            <p className="m-0 mt-0.5 text-[13px] text-muted">
              {challenge.winnerBadge ? `Badge « ${challenge.winnerBadge.name} » donné` : "Sans nouveau badge"}
            </p>
          </div>
          <button type="button" className={btnSecondary} onClick={() => open({ type: "removeWinner" })}>Retirer</button>
        </section>
      )}

      <h2 className="mb-3 text-sm font-semibold text-ink">Participations, les plus aimées en premier</h2>
      {challenge.entries.length === 0 ? (
        <div className={emptyState}>Personne n’a encore participé.</div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {challenge.entries.map((entry, index) => (
            <li key={entry.id} className={cx(surface, "overflow-hidden", challenge.winner?.id === entry.user.id && "border-accent")}>
              <video
                src={entry.url} poster={entry.thumbnailUrl ?? undefined} controls playsInline
                preload={entry.thumbnailUrl ? "none" : "metadata"} className="block aspect-[9/16] w-full bg-black object-contain"
              />
              <div className="flex flex-col gap-2 p-3">
                <div>
                  <Link href={`/admin/users/${entry.user.id}/edit`} className="block truncate text-sm font-semibold text-ink no-underline hover:underline">
                    {index + 1}. @{entry.user.username}
                  </Link>
                  <p className="m-0 mt-0.5 text-[13px] text-muted">{plural(entry.likes, "like")} · {plural(entry.views, "vue")}</p>
                </div>
                {challenge.winner?.id === entry.user.id ? (
                  <span className="inline-flex h-9 items-center text-[13px] font-semibold text-brand-light">🏆 Gagnant</span>
                ) : (
                  <button type="button" className={btnSecondary} onClick={() => open({ type: "winner", entry })}>Désigner</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog && content && (
        <AdminModal
          title={content.title}
          onClose={close}
          footer={
            <>
              <button type="button" className={btnSecondary} disabled={isSubmitting} onClick={close}>Annuler</button>
              <button type="button" className={dialog.type === "winner" ? btnPrimary : btnDanger} disabled={isSubmitting} onClick={confirm}>
                {isSubmitting ? "En cours..." : content.action}
              </button>
            </>
          }
        >
          {dialogError && <div className={alertError}>{dialogError}</div>}
          <p className="m-0 text-sm leading-relaxed text-muted">{content.text}</p>
          {dialog.type === "winner" && (
            <div className={cx(field, "mt-5")}>
              <label htmlFor="winner-badge" className={label}>Badge pour son profil</label>
              <select id="winner-badge" className={select} value={badgeId} onChange={(e) => setBadgeId(e.target.value)}>
                <option value="">Aucun badge</option>
                {badges.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <span className={hint}>Badges « à la main » de la page Badges.</span>
            </div>
          )}
        </AdminModal>
      )}
    </div>
  );
}
