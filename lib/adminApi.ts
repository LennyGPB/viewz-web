"use client";

import type { BadgeCriterion, BadgeRarity } from "./badges";

// Client léger pour parler à nos propres Route Handlers (/api/admin/*, etc.),
// jamais directement à l'API NestJS : le token reste dans un cookie httpOnly
// que le navigateur ne peut pas lire.
// Représentation générique d'une ressource admin (post, event, spotlight...).
// Le détail des champs varie par type de ressource ; on ne type que ce qui
// est commun (id) et on accède au reste via String()/Number() côté UI.
export interface AdminRecord {
  id: string;
  [key: string]: unknown;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "message" in body
        ? String((body as { message: unknown }).message)
        : `Erreur (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

// --- Recherches (annonces) ---
export const getAdminPosts = (search?: string) =>
  request<AdminRecord[]>(`/api/admin/posts${search ? `?search=${encodeURIComponent(search)}` : ""}`);
export const deleteAdminPost = (id: string) => request(`/api/admin/posts/${id}`, { method: "DELETE" });
export const getAdminPost = (id: string) => request<AdminRecord>(`/api/admin/posts/${id}`);
export const createAdminOfficialPost = (payload: Record<string, unknown>) =>
  request<AdminRecord>("/api/admin/posts", { method: "POST", body: JSON.stringify(payload) });
export const updateAdminPost = (id: string, payload: Record<string, unknown>) =>
  request<AdminRecord>(`/api/admin/posts/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

// --- Styles de danse (lus en base) ---
export interface AdminStyle {
  id: string;
  name: string;
  _count: { users: number; posts: number; events: number };
}
export const getAdminStyles = () => request<AdminStyle[]>("/api/admin/styles");
export const createAdminStyle = (name: string) =>
  request<AdminStyle>("/api/admin/styles", { method: "POST", body: JSON.stringify({ name }) });
export const deleteAdminStyle = (id: string) => request(`/api/admin/styles/${id}`, { method: "DELETE" });

// --- Événements ---
export const getAdminEvents = () => request<AdminRecord[]>("/api/admin/events");
export const getAdminEvent = (id: string) => request<AdminRecord>(`/api/admin/events/${id}`);
export const deleteAdminEvent = (id: string) => request(`/api/admin/events/${id}`, { method: "DELETE" });
export const createEvent = (payload: Record<string, unknown>) =>
  request<AdminRecord>("/api/events", { method: "POST", body: JSON.stringify(payload) });
export const updateAdminEvent = (id: string, payload: Record<string, unknown>) =>
  request<AdminRecord>(`/api/admin/events/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

// --- Événements proposés par l'IA ---
export type EventCandidateStatus = "PENDING" | "PUBLISHED" | "REJECTED";
export interface AdminEventCandidate {
  id: string;
  status: EventCandidateStatus;
  title: string;
  description: string;
  eventType: string;
  scheduleType: string;
  // Heure de Paris, « AAAA-MM-JJTHH:mm » ou « AAAA-MM-JJ ».
  startDate: string | null;
  endDate: string | null;
  recurrenceDays: number[];
  recurrenceTime: string | null;
  city: string | null;
  price: number | null;
  link: string | null;
  imageUrl: string | null;
  styles: string[];
  sourceUrl: string;
  confidence: "low" | "medium" | "high";
  notes: string | null;
  eventId: string | null;
  createdAt: string;
}
export interface EventScanRun {
  id: string;
  status: "RUNNING" | "SUCCESS" | "FAILED";
  manual: boolean;
  found: number;
  added: number;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}
export interface EventAiStatus {
  configured: boolean;
  running: boolean;
  lastRun: EventScanRun | null;
  pendingCount: number;
}
export type EventSourceType = "WEBSITE" | "SEARCH";
export interface AdminEventSource {
  id: string;
  type: EventSourceType;
  value: string;
  label: string | null;
  active: boolean;
}
export const getEventAiStatus = () => request<EventAiStatus>("/api/admin/event-ai/status");
export const startEventAiScan = () => request<EventScanRun>("/api/admin/event-ai/scan", { method: "POST" });
export const getEventCandidates = (status?: EventCandidateStatus) =>
  request<AdminEventCandidate[]>(`/api/admin/event-ai/candidates${status ? `?status=${status}` : ""}`);
export const getEventCandidate = (id: string) => request<AdminEventCandidate>(`/api/admin/event-ai/candidates/${id}`);
export const rejectEventCandidate = (id: string) =>
  request<AdminEventCandidate>(`/api/admin/event-ai/candidates/${id}/reject`, { method: "POST" });
export const restoreEventCandidate = (id: string) =>
  request<AdminEventCandidate>(`/api/admin/event-ai/candidates/${id}/restore`, { method: "POST" });
export const markEventCandidatePublished = (id: string, eventId: string) =>
  request<AdminEventCandidate>(`/api/admin/event-ai/candidates/${id}/published`, {
    method: "POST",
    body: JSON.stringify({ eventId }),
  });
export const getEventSources = () => request<AdminEventSource[]>("/api/admin/event-ai/sources");
export const createEventSource = (payload: { type: EventSourceType; value: string; label?: string }) =>
  request<AdminEventSource>("/api/admin/event-ai/sources", { method: "POST", body: JSON.stringify(payload) });
export const updateEventSource = (id: string, active: boolean) =>
  request<AdminEventSource>(`/api/admin/event-ai/sources/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
export const deleteEventSource = (id: string) => request(`/api/admin/event-ai/sources/${id}`, { method: "DELETE" });

// --- Scène (vidéos / images) ---
export const getAdminSpotlights = () => request<AdminRecord[]>("/api/admin/spotlights");
export const deleteAdminSpotlight = (id: string) => request(`/api/admin/spotlights/${id}`, { method: "DELETE" });
export type SpotlightChannel = "SCENE_VIEWZ" | "NEWZ";
export type SpotlightMediaType = "VIDEO" | "IMAGE";
export interface CreateSpotlightPayload {
  title: string;
  description?: string;
  channel: SpotlightChannel;
  mediaType: SpotlightMediaType;
  videoUrl?: string;
  videoObjectKey?: string;
  imageUrl?: string;
  imageObjectKey?: string;
}
// Publiée au nom du compte admin connecté (comme depuis l'app).
export const createAdminSpotlight = (payload: CreateSpotlightPayload) =>
  request<AdminRecord>("/api/spotlight", {
    method: "POST",
    body: JSON.stringify({ ...payload, type: "MOMENT", source: "VIEWZ" }),
  });

// --- Spots de danse ---
export const getAdminDanceSpots = () => request<AdminRecord[]>("/api/admin/dance-spots");
export const getAdminDanceSpot = (id: string) => request<AdminRecord>(`/api/admin/dance-spots/${id}`);
export const deleteAdminDanceSpot = (id: string) => request(`/api/admin/dance-spots/${id}`, { method: "DELETE" });
export const createDanceSpot = (payload: Record<string, unknown>) =>
  request<AdminRecord>("/api/dance-spots", { method: "POST", body: JSON.stringify(payload) });
export const updateAdminDanceSpot = (id: string, payload: Record<string, unknown>) =>
  request<AdminRecord>(`/api/admin/dance-spots/${id}`, { method: "PATCH", body: JSON.stringify(payload) });

// --- Utilisateurs ---
export const getAdminUsers = (search?: string) =>
  request<AdminRecord[]>(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`);
export const deleteAdminUser = (id: string) => request(`/api/admin/users/${id}`, { method: "DELETE" });
export const getAdminUser = (id: string) => request<AdminRecord>(`/api/admin/users/${id}`);
export const updateAdminUser = (id: string, payload: { username?: string; bio?: string | null; role?: UserRole; longVideosAllowed?: boolean }) =>
  request<AdminRecord>(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
export type UserRole = "USER" | "ORGANIZER" | "STUDIO" | "SCHOOL" | "ADMIN";
export type UserVerification = "DEFAULT" | "VERIFIED" | "OFFICIAL";
export const updateAdminUserVerification = (id: string, verification: UserVerification) =>
  request<AdminRecord>(`/api/admin/users/${id}/verification`, { method: "PATCH", body: JSON.stringify({ verification }) });

// --- Demandes organisateur ---
export type OrganizerRequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export interface AdminOrganizerRequest {
  id: string;
  orgName: string;
  city: string;
  message: string;
  link: string | null;
  eventTypes: string[];
  status: OrganizerRequestStatus;
  createdAt: string;
  user: { id: string; username: string; email: string; profilePic: string | null; role: UserRole };
}
export const getAdminOrganizerRequests = (status?: OrganizerRequestStatus) =>
  request<AdminOrganizerRequest[]>(`/api/admin/organizer-requests${status ? `?status=${status}` : ""}`);
export const approveAdminOrganizerRequest = (id: string) =>
  request<AdminOrganizerRequest & { messageSent: boolean }>(`/api/admin/organizer-requests/${id}/approve`, { method: "POST" });
export const rejectAdminOrganizerRequest = (id: string) =>
  request<AdminOrganizerRequest>(`/api/admin/organizer-requests/${id}/reject`, { method: "POST" });

// --- Demandes de spot (« Propose un spot » dans l'app) ---
export type SpotSuggestionStatus = "PENDING" | "APPROVED" | "REJECTED";
export interface AdminSpotSuggestion {
  id: string;
  content: string;
  status: SpotSuggestionStatus;
  createdAt: string;
  user: { id: string; username: string; email: string; profilePic: string | null };
}
export const getAdminSpotSuggestions = (status?: SpotSuggestionStatus) =>
  request<AdminSpotSuggestion[]>(`/api/admin/spot-suggestions${status ? `?status=${status}` : ""}`);
export const approveAdminSpotSuggestion = (id: string) =>
  request<AdminSpotSuggestion & { messageSent: boolean }>(`/api/admin/spot-suggestions/${id}/approve`, { method: "POST" });
export const rejectAdminSpotSuggestion = (id: string) =>
  request<AdminSpotSuggestion>(`/api/admin/spot-suggestions/${id}/reject`, { method: "POST" });

// --- Badges ---
export interface AdminBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: BadgeRarity;
  criterion: BadgeCriterion | null;
  threshold: number | null;
  _count: { users: number };
}
export type BadgeInput = Pick<AdminBadge, "name" | "description" | "icon" | "rarity" | "criterion" | "threshold">;
export const getAdminBadges = () => request<AdminBadge[]>("/api/admin/badges");
export const createAdminBadge = (payload: BadgeInput) =>
  request<AdminBadge>("/api/admin/badges", { method: "POST", body: JSON.stringify(payload) });
export const updateAdminBadge = (id: string, payload: Partial<BadgeInput>) =>
  request<AdminBadge>(`/api/admin/badges/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
export const deleteAdminBadge = (id: string) => request(`/api/admin/badges/${id}`, { method: "DELETE" });

export interface AdminUserBadge {
  awardedAt: string;
  visible: boolean;
  badge: Pick<AdminBadge, "id" | "name" | "description" | "icon" | "rarity" | "criterion">;
  awardedBy: { username: string } | null;
}
export const getAdminUserBadges = (userId: string) => request<AdminUserBadge[]>(`/api/admin/users/${userId}/badges`);
export const awardAdminUserBadge = (userId: string, badgeId: string) =>
  request(`/api/admin/users/${userId}/badges`, { method: "POST", body: JSON.stringify({ badgeId }) });
export const revokeAdminUserBadge = (userId: string, badgeId: string) =>
  request(`/api/admin/users/${userId}/badges/${badgeId}`, { method: "DELETE" });

// --- Challenges ---
type ChallengeUser = { id: string; username: string; profilePic: string | null };
export interface AdminChallenge {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  endsAt: string;
  createdAt: string;
  participants: number;
  winner: ChallengeUser | null;
  // Badge donné au gagnant par ce challenge
  winnerBadge: Pick<AdminBadge, "id" | "name" | "icon" | "rarity"> | null;
}
export interface AdminChallengeEntry {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  createdAt: string;
  user: ChallengeUser;
  likes: number;
  views: number;
}
export type AdminChallengeDetail = AdminChallenge & { entries: AdminChallengeEntry[] };
export interface ChallengeInput {
  title: string;
  description: string;
  endsAt: string;
  imageUrl?: string | null;
  imageObjectKey?: string | null;
}
export const getAdminChallenges = () => request<AdminChallenge[]>("/api/admin/challenges");
export const getAdminChallenge = (id: string) => request<AdminChallengeDetail>(`/api/admin/challenges/${id}`);
export const createAdminChallenge = (payload: ChallengeInput) =>
  request<AdminChallengeDetail>("/api/admin/challenges", { method: "POST", body: JSON.stringify(payload) });
export const updateAdminChallenge = (id: string, payload: Partial<ChallengeInput>) =>
  request<AdminChallengeDetail>(`/api/admin/challenges/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
export const deleteAdminChallenge = (id: string) => request(`/api/admin/challenges/${id}`, { method: "DELETE" });
export const setAdminChallengeWinner = (id: string, userId: string, badgeId?: string) =>
  request<AdminChallengeDetail>(`/api/admin/challenges/${id}/winner`, { method: "POST", body: JSON.stringify({ userId, badgeId }) });
export const removeAdminChallengeWinner = (id: string) =>
  request<AdminChallengeDetail>(`/api/admin/challenges/${id}/winner`, { method: "DELETE" });

// --- Médias des profils ---
export interface AdminUserMedia {
  id: string;
  username: string;
  updatedAt: string;
  profilePic: string | null;
  profileVideos: string[];
  profilePhotos: string[];
}
export const getAdminUserMedia = (search?: string) =>
  request<AdminUserMedia[]>(`/api/admin/user-media${search ? `?search=${encodeURIComponent(search)}` : ""}`);
export const deleteAdminUserMedia = (userId: string, url: string) =>
  request(`/api/admin/users/${userId}/media?url=${encodeURIComponent(url)}`, { method: "DELETE" });

// --- Stats ---
export interface AdminStats {
  posts: number;
  events: number;
  spotlights: number;
  danceSpots: number;
  users: number;
}
export const getAdminStats = () => request<AdminStats>("/api/admin/stats");

// --- Activation (premières vidéos, actifs, rétention, cartes, vues) ---
export interface RetentionRate { base: number; rate: number | null }
export interface AdminActivation {
  trackingSince: string | null;
  signupsPerWeek: { week: string; count: number }[];
  firstVideo: { cohort: number; postedWithin7Days: number; postedEver: number; rate: number | null };
  active: { dau: number; wau: number; mau: number };
  retention: { j1: RetentionRate; j7: RetentionRate; j30: RetentionRate };
  cards: { total: number; last7Days: number };
  videoViews: { last7Days: number; videos: number; viewers: number };
}
export const getAdminActivation = () => request<AdminActivation>("/api/admin/activation");

// --- Notifications à tout le monde ---
export const getBroadcastRecipients = () => request<{ count: number }>("/api/admin/notifications/recipients");
export const sendBroadcastNotification = (title: string, body: string) =>
  request<{ recipients: number }>("/api/admin/notifications/broadcast", {
    method: "POST",
    body: JSON.stringify({ title, body }),
  });

// --- Upload (présigné R2) ---
export interface PresignedUpload {
  uploadUrl: string;
  url: string;
  objectKey: string;
}
export const getPresignedUpload = (payload: { type: "image" | "video"; contentType: string; fileSize: number }) =>
  request<PresignedUpload>("/api/upload/presigned-url", { method: "POST", body: JSON.stringify(payload) });

// --- Lieux (autocomplete Google Places proxifié par l'API) ---
export interface PlacePrediction {
  place_id: string;
  description: string;
}
export const getPlacePredictions = (input: string) =>
  request<{ status: string; predictions: PlacePrediction[] }>(
    `/api/places/autocomplete?input=${encodeURIComponent(input)}`,
  );

export interface PlaceDetails {
  status: string;
  result: { geometry: { location: { lat: number; lng: number } } };
}
export const getPlaceDetails = (placeId: string) =>
  request<PlaceDetails>(`/api/places/details?placeId=${encodeURIComponent(placeId)}`);

export const uploadFileToR2 = async (uploadUrl: string, file: File) => {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error(`Échec de l'upload (${response.status})`);
};
