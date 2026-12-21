"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  createAdminChallenge, getPresignedUpload, updateAdminChallenge, uploadFileToR2, type AdminChallenge,
} from "@/lib/adminApi";
import AdminHeading from "../AdminHeading";
import {
  alertError, btnPrimary, btnSecondary, field, fileInput, formSection, hint, input, label, textarea,
} from "../adminUi";

const TITLE_MAX = 40; // affiché dans un filtre de la Scène
const DESCRIPTION_MAX = 500;

// Date ISO → valeur d'un champ datetime-local (heure de l'ordinateur).
const toLocalInput = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export default function ChallengeForm({ challenge }: { challenge?: AdminChallenge }) {
  const router = useRouter();
  const initialEnd = challenge ? toLocalInput(challenge.endsAt) : "";
  const [title, setTitle] = useState(challenge?.title ?? "");
  const [description, setDescription] = useState(challenge?.description ?? "");
  const [endsAt, setEndsAt] = useState(initialEnd);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);

  const preview = filePreview ?? (removeImage ? null : challenge?.imageUrl ?? null);
  const backHref = challenge ? `/admin/challenges/${challenge.id}` : "/admin/challenges";

  const handleFile = (file: File | null) => {
    setImageFile(file);
    setFilePreview(file ? URL.createObjectURL(file) : null);
    if (file) setRemoveImage(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      let image: { imageUrl: string | null; imageObjectKey: string | null } | undefined;
      if (imageFile) {
        const presigned = await getPresignedUpload({ type: "image", contentType: imageFile.type, fileSize: imageFile.size });
        await uploadFileToR2(presigned.uploadUrl, imageFile);
        image = { imageUrl: presigned.url, imageObjectKey: presigned.objectKey };
      } else if (removeImage && challenge?.imageUrl) {
        image = { imageUrl: null, imageObjectKey: null };
      }

      const saved = challenge
        ? await updateAdminChallenge(challenge.id, {
            title, description, ...image,
            ...(endsAt !== initialEnd && { endsAt: new Date(endsAt).toISOString() }),
          })
        : await createAdminChallenge({ title, description, endsAt: new Date(endsAt).toISOString(), ...image });
      router.push(`/admin/challenges/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <AdminHeading
        title={challenge ? "Modifier le challenge" : "Nouveau challenge"}
        description={challenge ? undefined : "Il apparaît tout de suite sur la home de l’app et dans les filtres de la Scène, jusqu’à sa date de fin."}
        back={{ href: backHref, label: challenge ? challenge.title : "Challenges" }}
      />

      {error && <div className={alertError}>{error}</div>}

      <form className="flex max-w-[760px] flex-col gap-4 sm:gap-5" onSubmit={handleSubmit}>
        <section className={formSection}>
          <div className={field}>
            <label htmlFor="title" className={label}>Nom</label>
            <input id="title" className={input} required maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} />
            <span className={hint}>{title.length}/{TITLE_MAX} · affiché dans les filtres et comme tag des vidéos</span>
          </div>

          <div className={field}>
            <label htmlFor="description" className={label}>Consigne</label>
            <textarea
              id="description" className={textarea} required maxLength={DESCRIPTION_MAX} value={description}
              placeholder="Poste ta vidéo sur la musique…" onChange={(e) => setDescription(e.target.value)}
            />
            <span className={hint}>{description.length}/{DESCRIPTION_MAX}</span>
          </div>

          <div className={field}>
            <label htmlFor="endsAt" className={label}>Fin du challenge</label>
            <input
              id="endsAt" type="datetime-local" className={`${input} [color-scheme:dark] sm:max-w-[260px]`} required
              value={endsAt} onChange={(e) => setEndsAt(e.target.value)}
            />
          </div>

          <div className={field}>
            <label htmlFor="image" className={label}>Image (facultative, format paysage)</label>
            <input id="image" className={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleFile(e.target.files?.[0] ?? null)} />
            {preview && (
              <div className="mt-1 max-w-[360px] overflow-hidden rounded-lg border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Aperçu" className="block w-full" />
              </div>
            )}
            {preview && !imageFile && (
              <button type="button" className={`${btnSecondary} self-start`} onClick={() => setRemoveImage(true)}>Retirer l’image</button>
            )}
          </div>
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={btnSecondary} disabled={isSubmitting} onClick={() => router.push(backHref)}>Annuler</button>
          <button type="submit" className={btnPrimary} disabled={isSubmitting}>
            {isSubmitting ? "Enregistrement..." : challenge ? "Enregistrer" : "Lancer le challenge"}
          </button>
        </div>
      </form>
    </div>
  );
}
