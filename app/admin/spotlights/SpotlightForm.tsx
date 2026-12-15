"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  createAdminSpotlight, getPresignedUpload, type SpotlightChannel, type SpotlightMediaType,
} from "@/lib/adminApi";
import AdminHeading from "../AdminHeading";
import {
  alertError, btnPrimary, btnSecondary, chip, field, fileInput, formSection, formSectionTitle, hint, input, label, textarea,
} from "../adminUi";

// Mêmes limites que l'API (UploadService) : on les vérifie ici pour éviter
// d'envoyer 500 Mo pour rien. Le codec (H.264 / AAC) n'est vérifiable que côté serveur.
const LIMITS = {
  VIDEO: { types: ["video/mp4"], maxBytes: 500 * 1024 * 1024, maxSeconds: 10 * 60, accept: "video/mp4" },
  IMAGE: { types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 10 * 1024 * 1024, maxSeconds: 0, accept: "image/jpeg,image/png,image/webp" },
} as const;

const CHANNELS: { value: SpotlightChannel; label: string; hint: string }[] = [
  { value: "SCENE_VIEWZ", label: "Scène ViewZ", hint: "Les meilleurs moments de la communauté." },
  { value: "NEWZ", label: "NewZ", hint: "Les actus et coulisses de ViewZ." },
];

const readVideoMeta = (url: string) =>
  new Promise<{ duration: number; width: number; height: number }>((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
    video.onerror = () => reject(new Error("Impossible de lire cette vidéo dans le navigateur."));
    video.src = url;
  });

// PUT direct vers R2 avec suivi de progression (fetch ne le permet pas).
const putWithProgress = (uploadUrl: string, file: File, onProgress: (percent: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Échec de l'upload (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Échec de l'upload (réseau)."));
    xhr.send(file);
  });

const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} Mo`;

export default function SpotlightForm() {
  const router = useRouter();
  const [channel, setChannel] = useState<SpotlightChannel>("SCENE_VIEWZ");
  const [mediaType, setMediaType] = useState<SpotlightMediaType>("VIDEO");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Libère l'aperçu local quand il change ou quand on quitte la page.
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const resetFile = () => {
    setFile(null);
    setPreviewUrl(null);
    setFileError(null);
  };

  const changeMediaType = (next: SpotlightMediaType) => {
    if (next === mediaType) return;
    setMediaType(next);
    resetFile();
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    event.target.value = "";
    resetFile();
    if (!picked) return;

    const limits = LIMITS[mediaType];
    if (!(limits.types as readonly string[]).includes(picked.type)) {
      setFileError(mediaType === "VIDEO" ? "La vidéo doit être un fichier MP4." : "L'image doit être en JPG, PNG ou WebP.");
      return;
    }
    if (picked.size > limits.maxBytes) {
      setFileError(`Fichier trop lourd (${formatSize(picked.size)}, maximum ${formatSize(limits.maxBytes)}).`);
      return;
    }

    const url = URL.createObjectURL(picked);
    if (mediaType === "VIDEO") {
      try {
        const meta = await readVideoMeta(url);
        if (meta.duration > limits.maxSeconds + 0.25) {
          URL.revokeObjectURL(url);
          setFileError(`La vidéo dure ${Math.floor(meta.duration / 60)} min ${Math.round(meta.duration % 60)} s : ${limits.maxSeconds / 60} min maximum.`);
          return;
        }
        if (Math.min(meta.width, meta.height) > 1080 || Math.max(meta.width, meta.height) > 1920) {
          URL.revokeObjectURL(url);
          setFileError(`Résolution ${meta.width}×${meta.height} : 1080p maximum (1080×1920).`);
          return;
        }
      } catch (err) {
        URL.revokeObjectURL(url);
        setFileError(err instanceof Error ? err.message : "Vidéo illisible.");
        return;
      }
    }
    setFile(picked);
    setPreviewUrl(url);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setError(mediaType === "VIDEO" ? "Choisis une vidéo." : "Choisis une image.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const type = mediaType === "VIDEO" ? "video" : "image";
      const presigned = await getPresignedUpload({ type, contentType: file.type, fileSize: file.size });
      setProgress(0);
      await putWithProgress(presigned.uploadUrl, file, setProgress);
      setProgress(null);
      await createAdminSpotlight({
        title: title.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        channel,
        mediaType,
        ...(mediaType === "VIDEO"
          ? { videoUrl: presigned.url, videoObjectKey: presigned.objectKey }
          : { imageUrl: presigned.url, imageObjectKey: presigned.objectKey }),
      });
      router.push("/admin/spotlights");
      router.refresh();
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : "Impossible de publier ce contenu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLabel = progress !== null
    ? `Envoi ${progress} %`
    : isSubmitting
      ? mediaType === "VIDEO" ? "Vérification de la vidéo..." : "Publication..."
      : "Publier";

  return (
    <div>
      <AdminHeading
        title="Publier dans la Scène"
        description="Le contenu apparaît dans l'onglet Scène de l'app, au nom de ton compte admin."
        back={{ href: "/admin/spotlights", label: "Scène" }}
      />

      {error && <div className={alertError}>{error}</div>}

      <form className="flex max-w-[760px] flex-col gap-4 sm:gap-5" onSubmit={handleSubmit}>
        <section className={formSection}>
          <h2 className={formSectionTitle}>Rubrique</h2>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((option) => (
              <button key={option.value} type="button" className={chip(channel === option.value)} onClick={() => setChannel(option.value)}>
                {option.label}
              </button>
            ))}
          </div>
          <span className={hint}>{CHANNELS.find((option) => option.value === channel)?.hint}</span>
        </section>

        <section className={formSection}>
          <h2 className={formSectionTitle}>Média</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={chip(mediaType === "VIDEO")} onClick={() => changeMediaType("VIDEO")}>Vidéo</button>
            <button type="button" className={chip(mediaType === "IMAGE")} onClick={() => changeMediaType("IMAGE")}>Image</button>
          </div>

          <div className={field}>
            <input
              key={mediaType}
              type="file"
              accept={LIMITS[mediaType].accept}
              className={fileInput}
              onChange={handleFile}
              disabled={isSubmitting}
            />
            <span className={hint}>
              {mediaType === "VIDEO"
                ? "MP4 (H.264 + AAC), 10 min maximum, 1080p maximum, 500 Mo maximum. Format vertical conseillé."
                : "JPG, PNG ou WebP, 10 Mo maximum. Format vertical conseillé."}
            </span>
            {fileError && <span className="text-xs text-red-300">{fileError}</span>}
          </div>

          {previewUrl && file && (
            <div className="flex flex-col gap-2">
              <div className="w-full max-w-[240px] overflow-hidden rounded-xl border border-line bg-black">
                {mediaType === "VIDEO" ? (
                  <video src={previewUrl} controls playsInline className="aspect-[9/16] w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="Aperçu" className="aspect-[9/16] w-full object-cover" />
                )}
              </div>
              <span className={hint}>{file.name} · {formatSize(file.size)}</span>
            </div>
          )}

          {progress !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[.08]">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          )}
        </section>

        <section className={formSection}>
          <h2 className={formSectionTitle}>Informations</h2>
          <div className={field}>
            <label htmlFor="title" className={label}>Titre</label>
            <input id="title" className={input} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className={field}>
            <label htmlFor="description" className={label}>Description (facultatif)</label>
            <textarea id="description" className={textarea} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
            <span className={hint}>{description.length}/2000</span>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link href="/admin/spotlights" className={btnSecondary}>Annuler</Link>
          <button type="submit" className={btnPrimary} disabled={isSubmitting || !file}>{submitLabel}</button>
        </div>
      </form>
    </div>
  );
}
