"use client";

import { use, useEffect, useState } from "react";
import { getAdminPost } from "@/lib/adminApi";
import { alertError, loadingState } from "../../../adminUi";
import PostForm, { type PostRecord } from "../../PostForm";

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [post, setPost] = useState<PostRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getAdminPost(id)
      .then((record) => setPost(record as PostRecord))
      .catch((err) => setError(err instanceof Error ? err.message : "Chargement impossible."))
      .finally(() => setIsLoading(false));
  }, [id]);

  if (isLoading) return <div className={loadingState}>Chargement...</div>;
  if (error || !post) return <div className={alertError}>{error ?? "Annonce introuvable."}</div>;

  return <PostForm post={post} />;
}
