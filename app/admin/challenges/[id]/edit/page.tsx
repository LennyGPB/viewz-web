"use client";

import { use, useEffect, useState } from "react";
import { getAdminChallenge, type AdminChallenge } from "@/lib/adminApi";
import { alertError, loadingState } from "../../../adminUi";
import ChallengeForm from "../../ChallengeForm";

export default function EditChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [challenge, setChallenge] = useState<AdminChallenge | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAdminChallenge(id)
      .then(setChallenge)
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."));
  }, [id]);

  if (error) return <div className={alertError}>{error}</div>;
  if (!challenge) return <div className={loadingState}>Chargement...</div>;
  return <ChallengeForm challenge={challenge} />;
}
