"use client";

import Link from "next/link";
import { useCallback } from "react";
import AdminIcon from "../AdminIcon";
import AdminResourceList from "../AdminResourceList";
import { btnPrimary } from "../adminUi";
import { getAdminSpotlights, deleteAdminSpotlight, type AdminRecord } from "@/lib/adminApi";

interface SpotlightItem extends AdminRecord {
  title: string;
  description?: string | null;
  channel: "SCENE_VIEWZ" | "NEWZ";
  mediaType: "IMAGE" | "VIDEO";
  videoUrl?: string | null;
  imageUrl?: string | null;
  createdAt: string;
  author?: { username: string };
}

const CHANNEL_LABELS: Record<SpotlightItem["channel"], string> = { SCENE_VIEWZ: "Scène ViewZ", NEWZ: "NewZ" };

export default function AdminSpotlightsPage() {
  const fetchItems = useCallback(() => getAdminSpotlights(), []);

  return (
    <AdminResourceList
      title="Scène"
      description="Vidéos et images publiées par l'équipe dans Scène ViewZ et NewZ. Les médias des profils sont dans « Médias des profils »."
      emptyLabel="Aucun contenu pour le moment."
      fetchItems={fetchItems}
      deleteItem={deleteAdminSpotlight}
      renderTitle={(item) => (item as SpotlightItem).title}
      renderSubtitle={(item) => {
        const spotlight = item as SpotlightItem;
        return `${CHANNEL_LABELS[spotlight.channel] ?? spotlight.channel} · ${spotlight.mediaType === "IMAGE" ? "Image" : "Vidéo"} · @${spotlight.author?.username ?? "?"}`;
      }}
      confirmLabel={(item) => (item as SpotlightItem).title}
      headerAction={
        <Link href="/admin/spotlights/new" className={btnPrimary}>
          <AdminIcon name="plus" size={16} />
          Publier dans la Scène
        </Link>
      }
      renderDetail={(item) => {
        const spotlight = item as SpotlightItem;
        return (
          <div className="flex flex-col gap-4">
            <div className="w-full max-w-[260px] overflow-hidden rounded-xl border border-line bg-black">
              {spotlight.mediaType === "VIDEO" && spotlight.videoUrl ? (
                <video src={spotlight.videoUrl} controls playsInline preload="metadata" className="aspect-[9/16] w-full object-cover" />
              ) : spotlight.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={spotlight.imageUrl} alt={spotlight.title} className="aspect-[9/16] w-full object-cover" />
              ) : null}
            </div>
            <p className="text-sm text-muted">
              {CHANNEL_LABELS[spotlight.channel] ?? spotlight.channel} · publié le{" "}
              {new Date(spotlight.createdAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
            </p>
            {spotlight.description && <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{spotlight.description}</p>}
          </div>
        );
      }}
    />
  );
}
