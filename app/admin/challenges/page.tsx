"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAdminChallenges, type AdminChallenge } from "@/lib/adminApi";
import AdminHeading from "../AdminHeading";
import AdminIcon from "../AdminIcon";
import BadgeIcon from "../BadgeIcon";
import { alertError, btnPrimary, cx, emptyState, loadingState, surface } from "../adminUi";
import ChallengeStatus, { isOver } from "./ChallengeStatus";

export default function AdminChallengesPage() {
  const [challenges, setChallenges] = useState<AdminChallenge[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAdminChallenges()
      .then(setChallenges)
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."));
  }, []);

  const running = challenges?.filter((challenge) => !isOver(challenge)) ?? [];
  const finished = (challenges?.filter(isOver) ?? []).sort((a, b) => b.endsAt.localeCompare(a.endsAt));

  return (
    <div>
      <AdminHeading
        title="Challenges"
        description="Un challenge en cours s’affiche sur la home de l’app et comme filtre dans la Scène. À sa date de fin, il en disparaît et tu peux désigner le gagnant."
        action={
          <Link href="/admin/challenges/new" className={btnPrimary}>
            <AdminIcon name="plus" size={16} />
            Lancer un challenge
          </Link>
        }
      />

      {error ? (
        <div className={alertError}>{error}</div>
      ) : !challenges ? (
        <div className={loadingState}>Chargement...</div>
      ) : (
        <div className="flex flex-col gap-9">
          <Section title="En cours" challenges={running} empty="Aucun challenge en cours." />
          <Section title="Terminés" challenges={finished} empty="Les challenges terminés et leurs gagnants apparaîtront ici." />
        </div>
      )}
    </div>
  );
}

function Section({ title, challenges, empty }: { title: string; challenges: AdminChallenge[]; empty: string }) {
  return (
    <section>
      <h2 className="mt-0 mb-3 text-lg font-semibold text-ink">
        {title} <span className="font-normal text-faint">{challenges.length}</span>
      </h2>
      {challenges.length === 0 ? (
        <div className={emptyState}>{empty}</div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {challenges.map((challenge) => <ChallengeRow key={challenge.id} challenge={challenge} />)}
        </div>
      )}
    </section>
  );
}

function ChallengeRow({ challenge }: { challenge: AdminChallenge }) {
  return (
    <Link
      href={`/admin/challenges/${challenge.id}`}
      className={cx(surface, "flex items-center gap-4 p-4 no-underline transition-colors hover:bg-white/[.04]")}
    >
      <span className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent/20 text-ink">
        {challenge.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={challenge.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          <AdminIcon name="award" size={22} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">{challenge.title}</span>
            <ChallengeStatus challenge={challenge} />
          </span>
          <span className="mt-1 block text-[13px] text-muted">
            {challenge.participants > 0 ? `${challenge.participants} participant${challenge.participants > 1 ? "s" : ""}` : "Aucun participant"}
          </span>
        </span>
        <Winner challenge={challenge} />
      </span>
      <AdminIcon name="chevronRight" size={17} className="shrink-0 text-faint" />
    </Link>
  );
}

function Winner({ challenge }: { challenge: AdminChallenge }) {
  const { winner, winnerBadge } = challenge;
  if (!winner) {
    return isOver(challenge) && challenge.participants > 0
      ? <span className="shrink-0 text-[13px] text-amber-300">Gagnant à désigner</span>
      : null;
  }
  return (
    <span className="flex min-w-0 items-center gap-2.5 sm:max-w-[260px]">
      {winner.profilePic ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={winner.profilePic} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/[.08] text-sm font-semibold uppercase text-ink">
          {winner.username.charAt(0)}
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-xs text-faint">Gagnant</span>
        <span className="block truncate text-sm font-semibold text-ink">@{winner.username}</span>
      </span>
      {winnerBadge && <span title={winnerBadge.name} className="shrink-0"><BadgeIcon icon={winnerBadge.icon} rarity={winnerBadge.rarity} size="sm" /></span>}
    </span>
  );
}
