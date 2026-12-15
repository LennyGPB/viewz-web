"use client";

import { use, useEffect, useState } from "react";
import { getEventCandidate, type AdminEventCandidate } from "@/lib/adminApi";
import { alertError, loadingState } from "../../../adminUi";
import EventForm, { type EventFormInitial } from "../../EventForm";

// Date de Paris « AAAA-MM-JJ[THH:mm] » → valeur lue par le formulaire (heure locale du navigateur).
const toFormDate = (value: string | null) => (value ? (value.length > 10 ? value : `${value}T00:00`) : null);

export default function PublishCandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [candidate, setCandidate] = useState<AdminEventCandidate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getEventCandidate(id)
      .then(setCandidate)
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."))
      .finally(() => setIsLoading(false));
  }, [id]);

  if (isLoading) return <div className={loadingState}>Chargement...</div>;
  if (error || !candidate) return <div className={alertError}>{error ?? "Proposition introuvable."}</div>;
  if (candidate.status === "PUBLISHED") return <div className={alertError}>Cette proposition a déjà été publiée.</div>;

  const initial: EventFormInitial = {
    title: candidate.title,
    description: candidate.description,
    city: candidate.city,
    eventType: candidate.eventType,
    scheduleType: candidate.scheduleType,
    eventDate: toFormDate(candidate.startDate),
    endDate: toFormDate(candidate.endDate),
    recurrenceDays: candidate.recurrenceDays,
    recurrenceTime: candidate.recurrenceTime,
    price: candidate.price,
    link: candidate.link ?? candidate.sourceUrl,
    styles: candidate.styles.map((name) => ({ id: name, name })),
    // Pas organisé par ViewZ.
    showOrganizer: false,
    registrationMode: "EXTERNAL",
  };

  return (
    <EventForm
      initial={initial}
      candidate={{ id: candidate.id, sourceUrl: candidate.sourceUrl, imageUrl: candidate.imageUrl, notes: candidate.notes }}
    />
  );
}
