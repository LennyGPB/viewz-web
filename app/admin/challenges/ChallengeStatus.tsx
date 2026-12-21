import type { AdminChallenge } from "@/lib/adminApi";
import { badge, cx } from "../adminUi";

export const isOver = (challenge: Pick<AdminChallenge, "endsAt">) => new Date(challenge.endsAt).getTime() <= Date.now();

export const endLabel = (challenge: Pick<AdminChallenge, "endsAt">) =>
  new Date(challenge.endsAt).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

// « En cours jusqu'au… » ou « Terminé le… »
export default function ChallengeStatus({ challenge }: { challenge: Pick<AdminChallenge, "endsAt"> }) {
  const over = isOver(challenge);
  return (
    <span className={cx(badge, !over && "border-emerald-500/30 bg-emerald-500/10 text-emerald-300")}>
      {over ? "Terminé le" : "En cours jusqu’au"} {endLabel(challenge)}
    </span>
  );
}
