import Constants from "expo-constants";
import { Platform } from "react-native";
import { type Encontro, type NovoEncontroInput } from "../data/mockEncontros";
import { isEventCategory } from "../data/eventCategories";
import { isDeploymentApiUrl } from "../../src/utils/apiEnvironment";
import { normalizePersonalRating, type PersonalRating } from "../../src/utils/personalRating";

type EventApiResponse = {
  isPrivate?: boolean;
  pinEmoji?: string;
  state: string;
  version: number;
  startsAtUtc: string;
  timeZoneId: string;
  id: string;
  eventCode: string;
  hostUserId: string;
  title: string;
  description: string;
  category: Encontro["tipo"];
  communityTags: string[];
  pricing: Encontro["preco"];
  date: string;
  time: string;
  host: string;
  city: string;
  district: string;
  address: string;
  imageUrl?: string;
  imageUrls?: string[];
  rating: number;
  totalRatings: number;
  participants: number;
  capacity: number;
  latitude: number;
  longitude: number;
  isOwner: boolean;
  isJoined: boolean;
};

type EventListResponse = {
  items: EventApiResponse[];
  page: number;
  totalPages: number;
  totalItems: number;
};

type UserProfileApiResponse = {
  personalRating?: unknown;
  profilePhotoId?: string | null;
  id: string;
  fullName: string;
  email: string;
  city: string;
  bio: string;
  interests: string[];
  plan: "starter" | "plus" | "friend";
  maxEventCapacity: number;
};

type AuthTokenApiResponse = {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfileApiResponse;
};

type MyEventsApiResponse = {
  created: EventListResponse;
  joined: EventListResponse;
};

type ApiRequestInit = RequestInit & {
  auth?: boolean;
};

export type UserProfile = {
  personalRating?: PersonalRating | null;
  profilePhotoId?: string | null;
  id: string;
  fullName: string;
  email: string;
  city: string;
  bio: string;
  interests: string[];
  plan: "starter" | "plus" | "friend";
  maxEventCapacity: number;
};

export type AuthPayload = {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfile;
};

export type UpdateProfileInput = Pick<UserProfile, "fullName" | "city" | "bio" | "interests">;

export type ParticipationRequest = { userId: string; name: string; createdAtUtc: string };
export type FriendEntry = { userId: string; name: string; profilePhotoId: string | null; status: "pending" | "accepted"; incoming: boolean; eventId: string | null };
export type ProfileExtras = { instagram: string; shareInstagramWithFriends: boolean; photos: string[] };
export async function fetchProfileExtras(userId: string) { return requestJson<ProfileExtras>(`/api/profile/${encodeURIComponent(userId)}/extras`, { auth: true }); }
export async function saveProfileExtras(instagram: string, shareInstagramWithFriends: boolean) { return requestJson<void>("/api/profile/extras", { auth: true, method: "PUT", body: JSON.stringify({ instagram, shareInstagramWithFriends }) }); }
export async function deleteGalleryPhoto(id: string) { return requestJson<void>(`/api/profile/photos/${encodeURIComponent(id)}`, { auth: true, method: "DELETE" }); }
export async function uploadGalleryPhoto(uri: string, mimeType?: string | null) {
  if (!accessToken) throw new Error("Entre na sua conta para enviar fotos.");
  const form = new FormData();
  form.append("file", { uri, name: mimeType === "image/png" ? "foto.png" : "foto.jpg", type: mimeType || "image/jpeg" } as unknown as Blob);
  const response = await fetch(`${resolveBaseUrl()}/api/profile/photos`, { method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, body: form });
  if (!response.ok) throw new Error("Não foi possível enviar a foto. Use JPEG ou PNG de até 3 MB.");
  return response.json() as Promise<{ id: string }>;
}
export async function fetchFriends() { return requestJson<FriendEntry[]>("/api/friends", { auth: true }); }
export async function eligibleFriends(eventId: string) { return requestJson<string[]>(`/api/friends/eligible/${encodeURIComponent(eventId)}`, { auth: true }); }
export async function requestFriend(userId: string, eventId: string) { return requestJson<void>(`/api/friends/requests/${encodeURIComponent(userId)}/events/${encodeURIComponent(eventId)}`, { auth: true, method: "POST" }); }
export async function acceptFriend(userId: string) { return requestJson<void>(`/api/friends/requests/${encodeURIComponent(userId)}/accept`, { auth: true, method: "POST" }); }
export async function removeFriend(userId: string) { return requestJson<void>(`/api/friends/${encodeURIComponent(userId)}`, { auth: true, method: "DELETE" }); }
export async function blockFriend(userId: string) { return requestJson<void>(`/api/friends/blocks/${encodeURIComponent(userId)}`, { auth: true, method: "POST" }); }
export type EventAnnouncement = { id: string; eventId: string; message: string; createdAtUtc: string };
export async function fetchEventAnnouncements(eventId: string) { return requestJson<EventAnnouncement[]>(`/api/events/${encodeURIComponent(eventId)}/announcements`, { auth: true }); }
export async function publishEventAnnouncement(eventId: string, message: string) { return requestJson<EventAnnouncement>(`/api/events/${encodeURIComponent(eventId)}/announcements`, { auth: true, method: "POST", body: JSON.stringify({ message }) }); }
export type Community = { id: string; name: string; description: string; interests: string; ownerId: string; coverPhotoId?: string | null; memberCount: number; isMember: boolean; requestStatus: string | null; canCreateEvents?: boolean; capacity?: number };
export type CommunityMember = { userId: string; name: string; canCreateEvents: boolean; profilePhotoId?: string | null };
export type CommunityRequestProfile = { userId: string; name: string; profilePhotoId: string | null; city: string; bio: string; interests: string[] };
export type CommunityEvent = { id: string; title: string; date: string; time: string; district: string; city: string; pinEmoji: string; participants: number; capacity: number };
export async function listGroups(search = "") { return requestJson<Community[]>(`/api/communities?search=${encodeURIComponent(search)}`, { auth: true }); }
export async function getGroup(id: string) { return requestJson<Community>(`/api/communities/${encodeURIComponent(id)}`, { auth: true }); }
export async function createGroup(input: { name: string; description: string; interests: string }) { return requestJson<{ id: string }>("/api/communities", { auth: true, method: "POST", body: JSON.stringify(input) }); }
export async function requestGroup(id: string) { return requestJson<{ status: string }>(`/api/communities/${encodeURIComponent(id)}/requests`, { auth: true, method: "POST" }); }
export async function groupMembers(id: string) { return requestJson<CommunityMember[]>(`/api/communities/${encodeURIComponent(id)}/members`, { auth: true }); }
export async function groupEvents(id: string) { return requestJson<CommunityEvent[]>(`/api/communities/${encodeURIComponent(id)}/events`, { auth: true }); }
export async function groupRequests(id: string) { return requestJson<ParticipationRequest[]>(`/api/communities/${encodeURIComponent(id)}/requests`, { auth: true }); }
export async function getCommunityRequestProfile(id: string, userId: string) { return requestJson<CommunityRequestProfile>(`/api/communities/${encodeURIComponent(id)}/requests/${encodeURIComponent(userId)}/profile`, { auth: true }); }
export async function getCommunityMemberProfile(id: string, userId: string) { return requestJson<CommunityRequestProfile>(`/api/communities/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}/profile`, { auth: true }); }
export async function decideGroupRequest(id: string, userId: string, approved: boolean) { return requestJson<void>(`/api/communities/${encodeURIComponent(id)}/requests/${encodeURIComponent(userId)}/decision`, { auth: true, method: "POST", body: JSON.stringify({ approved }) }); }
export async function setGroupPermission(id: string, userId: string, canCreateEvents: boolean) { return requestJson<void>(`/api/communities/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}/event-permission`, { auth: true, method: "PUT", body: JSON.stringify({ canCreateEvents }) }); }
export async function removeGroupMember(id: string, userId: string) { return requestJson<void>(`/api/communities/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, { auth: true, method: "DELETE" }); }
export async function transferGroup(id: string, userId: string) { return requestJson<void>(`/api/communities/${encodeURIComponent(id)}/transfer`, { auth: true, method: "POST", body: JSON.stringify({ userId }) }); }
export type AttendanceStatus = { confirmed: boolean; word: string | null; wordPending: boolean; presenceVerified?: boolean; presenceRequested?: boolean; canRequestPresence?: boolean };
export async function getAttendance(eventId: string) { return requestJson<AttendanceStatus>(`/api/events/${encodeURIComponent(eventId)}/attendance`, { auth: true }); }
export async function confirmAttendance(eventId: string) { return requestJson<AttendanceStatus>(`/api/events/${encodeURIComponent(eventId)}/attendance/confirm`, { auth: true, method: "POST" }); }
export type HostPresence = { canVerify: boolean; participants: { userId: string; verified: boolean; requested: boolean }[] };
export async function fetchHostPresence(eventId: string) { return requestJson<HostPresence>(`/api/events/${encodeURIComponent(eventId)}/attendance/presence`, { auth: true }); }
export async function verifyParticipantPresence(eventId: string, userId: string) { return requestJson<void>(`/api/events/${encodeURIComponent(eventId)}/attendance/presence/${encodeURIComponent(userId)}`, { auth: true, method: "POST" }); }
export async function requestPresenceVerification(eventId: string) { return requestJson<{ verified: boolean; requested: boolean }>(`/api/events/${encodeURIComponent(eventId)}/attendance/presence/request`, { auth: true, method: "POST" }); }
export async function setLegacyAttendanceWord(eventId: string, word: string) { return requestJson<{ word: string }>(`/api/events/${encodeURIComponent(eventId)}/attendance/word`, { auth: true, method: "PUT", body: JSON.stringify({ word }) }); }
export async function removeEventParticipant(eventId: string, userId: string) { return requestJson<void>(`/api/events/${encodeURIComponent(eventId)}/attendance/participants/${encodeURIComponent(userId)}`, { auth: true, method: "DELETE" }); }
export async function fetchRemovedParticipants(eventId: string) { return requestJson<{ userId: string; name: string }[]>(`/api/events/${encodeURIComponent(eventId)}/attendance/removed`, { auth: true }); }
export async function restoreEventParticipant(eventId: string, userId: string) { return requestJson<void>(`/api/events/${encodeURIComponent(eventId)}/attendance/removed/${encodeURIComponent(userId)}`, { auth: true, method: "DELETE" }); }
export async function getMyRequest(eventId: string) { return requestJson<{ status: string | null }>(`/api/events/${eventId}/requests/mine`, { auth: true }); }
export async function requestParticipation(eventId: string) { return requestJson<{ status: string }>(`/api/events/${eventId}/requests`, { auth: true, method: "POST" }); }
export async function getParticipationRequests(eventId: string) { return requestJson<ParticipationRequest[]>(`/api/events/${eventId}/requests`, { auth: true }); }
export async function decideParticipation(eventId: string, userId: string, approved: boolean) { return requestJson<void>(`/api/events/${eventId}/requests/${userId}/decision`, { auth: true, method: "POST", body: JSON.stringify({ approved }) }); }

export type EventParticipant = { id: string; fullName: string; profilePhotoId?: string | null; photoUrl?: string | null };
export async function fetchEventParticipants(eventId: string) {
  const items = await requestJson<EventParticipant[]>(`/api/events/${encodeURIComponent(eventId)}/participants`, { auth: true });
  return items.map((item) => ({ ...item, photoUrl: item.profilePhotoId ? mediaUrl(item.profilePhotoId) : null }));
}

export async function registerPushDevice(token: string, sessionToken: string) {
  await requestJson<void>("/api/push/devices", { method: "POST", headers: { Authorization: `Bearer ${sessionToken}` }, body: JSON.stringify({ token }) });
}
export async function revokeRemoteSession(sessionToken: string) {
  await requestJson<void>("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${sessionToken}` } });
}
export async function deactivateAccount() {
  await requestJson<void>("/api/account/deactivation", { auth: true, method: "POST" });
}

export type UserNotice = { id: string; eventId: string; chatConversationId?: string | null; message: string; createdAtUtc: string; readAtUtc: string | null };
export type ChatSummary = { id: string; eventId: string | null; otherUserId: string | null; title: string; profilePhotoId?: string | null; canSend: boolean; unread: number; lastMessageAtUtc: string | null };
export type ChatMessage = { id: number; clientId: string; senderId: string; senderName: string; text: string; createdAtUtc: string };
export type ChatPage = { messages: ChatMessage[]; hasMore: boolean; canSend: boolean };
export const listChats = () => requestJson<ChatSummary[]>("/api/chats", { auth: true });
export const openEventChat = (id: string) => requestJson<{ id: string }>(`/api/chats/events/${encodeURIComponent(id)}`, { auth: true, method: "POST" });
export const openFriendChat = (id: string) => requestJson<{ id: string }>(`/api/chats/friends/${encodeURIComponent(id)}`, { auth: true, method: "POST" });
export const fetchChatMessages = (id: string, before?: number) => requestJson<ChatPage>(`/api/chats/${encodeURIComponent(id)}/messages${before ? `?before=${before}` : ""}`, { auth: true });
export const sendChatMessage = (id: string, text: string, clientId: string) => requestJson<{ id: number }>(`/api/chats/${encodeURIComponent(id)}/messages`, { auth: true, method: "POST", body: JSON.stringify({ text, clientId }) });
export const markChatRead = (id: string, lastMessageId: number) => requestJson<void>(`/api/chats/${encodeURIComponent(id)}/read`, { auth: true, method: "PUT", body: JSON.stringify({ lastMessageId }) });
export async function fetchNotices() {
  return requestJson<UserNotice[]>("/api/notices", { auth: true });
}
export async function markNoticeRead(id: string) {
  await requestJson<void>(`/api/notices/${id}/read`, { auth: true, method: "PUT" });
}

export async function reportEvent(id: string, reason: string) {
  await requestJson<void>(`/api/events/${id}/reports`, { auth: true, method: "POST", body: JSON.stringify({ reason }) });
}

export type SafetyTarget = "event" | "community" | "user" | "message";
export type SafetyReport = { id: string; targetType: SafetyTarget; targetId: string; reason: string; status: string; createdAtUtc: string; context: string | null };
export async function reportSafety(targetType: SafetyTarget, targetId: string, reason: string) { return requestJson<{ message: string }>("/api/safety/reports", { auth: true, method: "POST", body: JSON.stringify({ targetType, targetId, reason }) }); }
export async function safetyAdminAccess() { return requestJson<{ isAdmin: boolean }>("/api/safety/reports/access", { auth: true }); }
export async function listSafetyReports() { return requestJson<SafetyReport[]>("/api/safety/reports", { auth: true }); }
export async function resolveSafetyReport(id: string, status: "resolved" | "dismissed") { return requestJson<void>(`/api/safety/reports/${encodeURIComponent(id)}`, { auth: true, method: "PUT", body: JSON.stringify({ status }) }); }
export async function takeSafetyAction(id: string, action: "remove-message" | "suspend-user" | "cancel-event") { return requestJson<void>(`/api/safety/reports/${encodeURIComponent(id)}/action`, { auth: true, method: "POST", body: JSON.stringify({ action }) }); }

export type EditEventInput = { version: number; title: string; description: string; date: string; time: string; capacity: number; address: string; latitude: number; longitude: number };

export async function editEvent(id: string, input: EditEventInput) {
  const response = await requestJson<EventApiResponse>(`/api/events/${id}`, { auth: true, method: "PUT", body: JSON.stringify(input) });
  return normalizeEncontro(response);
}

const API_PORT = 5085;
const REQUEST_TIMEOUT_MS = 10000;
let accessToken: string | null = null;

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

function resolveBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!__DEV__ && !isDeploymentApiUrl(envUrl)) {
    throw new Error("A URL HTTPS da API não foi configurada para esta versão do aplicativo.");
  }
  if (envUrl) {
    return envUrl.replace(/\/$/, "");
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:${API_PORT}`;
  }

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${API_PORT}`;
  }

  return `http://localhost:${API_PORT}`;
}

export function chatHubUrl() { return `${resolveBaseUrl()}/api/chat-hub`; }

export function mediaUrl(id: string) { return `${resolveBaseUrl()}/api/media/${encodeURIComponent(id)}`; }
// Only attach credentials to our own media endpoint, never to third-party images.
export function eventImageSource(uri: string) {
  try {
    const image = new URL(uri);
    const api = new URL(resolveBaseUrl());
    if (accessToken && image.origin === api.origin && image.pathname.startsWith('/api/media/'))
      return { uri, headers: { Authorization: `Bearer ${accessToken}` } };
  } catch { /* Local and malformed image URIs are passed through. */ }
  return { uri };
}

export type SelectedPhoto = { uri: string; mimeType?: string | null };
export async function uploadCommunityCover(id: string, photo: SelectedPhoto) {
  if (!accessToken) throw new Error("Entre na sua conta para enviar a capa.");
  const form = new FormData();
  form.append("file", { uri: photo.uri, name: photo.mimeType === "image/png" ? "capa.png" : "capa.jpg", type: photo.mimeType || "image/jpeg" } as unknown as Blob);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${resolveBaseUrl()}/api/communities/${encodeURIComponent(id)}/cover`, { method: "PUT", headers: { Authorization: `Bearer ${accessToken}` }, body: form, signal: controller.signal });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new ApiError(getErrorMessage(body, "Não foi possível salvar a capa."), response.status); }
  } finally { clearTimeout(timeout); }
}
export async function fetchEventPhotos(eventId: string) {
  const ids = await requestJson<string[]>(`/api/events/${encodeURIComponent(eventId)}/photos`, { auth: true });
  return ids.map(mediaUrl);
}
export async function uploadEventPhotos(eventId: string, photos: SelectedPhoto[]) {
  if (!accessToken) throw new Error("Entre na sua conta para enviar fotos.");
  const form = new FormData();
  photos.forEach((photo, index) => form.append("files", { uri: photo.uri, name: `foto-${index}.${photo.mimeType === "image/png" ? "png" : "jpg"}`, type: photo.mimeType || "image/jpeg" } as unknown as Blob));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`${resolveBaseUrl()}/api/events/${encodeURIComponent(eventId)}/photos`, { method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Idempotency-Key": eventId }, body: form, signal: controller.signal });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new ApiError(getErrorMessage(body, "Não foi possível enviar as fotos."), response.status); }
  } finally { clearTimeout(timer); }
}

export async function uploadProfilePhoto(uri: string, mimeType?: string | null) {
  if (!accessToken) throw new Error("Entre na sua conta para atualizar a foto.");
  const form = new FormData();
  form.append("file", { uri, name: mimeType === "image/png" ? "perfil.png" : "perfil.jpg", type: mimeType || "image/jpeg" } as unknown as Blob);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${resolveBaseUrl()}/api/media/profile-photo`, { method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, body: form, signal: controller.signal });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new ApiError(getErrorMessage(body, "Não foi possível salvar a foto."), response.status); }
    return await response.json() as { id: string };
  } finally { clearTimeout(timeout); }
}

function normalizeEncontro(item: EventApiResponse): Encontro {
  return {
    isPrivate: item.isPrivate ?? false,
    pinEmoji: item.pinEmoji || "📍",
    state: item.state,
    version: item.version,
    startsAtUtc: item.startsAtUtc,
    timeZoneId: item.timeZoneId,
    id: item.id,
    codigo: item.eventCode,
    hostUserId: item.hostUserId,
    titulo: item.title,
    descricao: item.description,
    tipo: isEventCategory(item.category) ? item.category : "outros",
    comunidadeTags: item.communityTags,
    preco: item.pricing,
    data: item.date,
    hora: item.time.slice(0, 5),
    anfitriao: item.host,
    cidade: item.city,
    bairro: item.district,
    endereco: item.address,
    imagemUrl: item.imageUrl,
    imagensUrls: item.imageUrls,
    nota: item.rating,
    totalAvaliacoes: item.totalRatings,
    participantes: item.participants,
    capacidade: item.capacity,
    latitude: item.latitude,
    longitude: item.longitude,
    isOwner: item.isOwner,
    isJoined: item.isJoined,
  };
}

function toEventPayload(input: NovoEncontroInput) {
  return {
    communityId: input.communityId,
    attendanceWord: input.attendanceWord,
    isPrivate: input.isPrivate ?? false,
    pinEmoji: input.pinEmoji ?? "📍",
    timeZoneId: input.timeZoneId ?? "America/Sao_Paulo",
    capacity: input.capacidade,
    title: input.titulo,
    description: input.descricao,
    category: input.tipo,
    communityTags: input.comunidadeTags,
    pricing: input.preco,
    date: input.data,
    time: input.hora.length === 5 ? `${input.hora}:00` : input.hora,
    city: input.cidade,
    district: input.bairro,
    address: input.endereco,
    imageUrl: input.imagemUrl,
    rating: input.nota ?? 5,
    totalRatings: input.totalAvaliacoes ?? 1,
    latitude: input.latitude,
    longitude: input.longitude,
  };
}

function normalizeUser(item: UserProfileApiResponse): UserProfile {
  return {
    id: item.id,
    profilePhotoId: item.profilePhotoId,
    ...(item.personalRating !== undefined && { personalRating: normalizePersonalRating(item.personalRating) }),
    fullName: item.fullName,
    email: item.email,
    city: item.city,
    bio: item.bio,
    interests: item.interests,
    plan: item.plan,
    maxEventCapacity: item.maxEventCapacity,
  };
}

function normalizeAuthPayload(item: AuthTokenApiResponse): AuthPayload {
  return {
    accessToken: item.accessToken,
    expiresAtUtc: item.expiresAtUtc,
    user: normalizeUser(item.user),
  };
}

function getErrorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object") {
    const directMessage = "message" in payload ? payload.message : undefined;
    if (typeof directMessage === "string" && directMessage.trim()) {
      return directMessage;
    }

    const errors = "errors" in payload ? payload.errors : undefined;
    if (errors && typeof errors === "object") {
      const firstErrorGroup = Object.values(errors as Record<string, unknown>).find(Array.isArray);
      if (firstErrorGroup && firstErrorGroup.length > 0 && typeof firstErrorGroup[0] === "string") {
        return firstErrorGroup[0];
      }
    }
    const title = "title" in payload ? payload.title : undefined;
    if (typeof title === "string" && title.trim()) return title;
  }

  return fallback;
}

async function requestJson<T>(path: string, init?: ApiRequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  if (init?.auth && accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  let response: Response;

  try {
    response = await fetch(`${resolveBaseUrl()}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("A API demorou demais para responder. Confira se o backend esta rodando e acessivel na sua rede.");
    }

    throw error;
  }

  clearTimeout(timeoutId);

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    throw new ApiError(getErrorMessage(payload, `API retornou ${response.status} em ${path}.`), response.status);
  }

  if (response.status === 204 || response.headers?.get("content-length") === "0") {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function setApiAccessToken(nextAccessToken: string | null) {
  accessToken = nextAccessToken;
}

export async function fetchEncontros() {
  const response = await requestJson<EventListResponse>("/api/events?page=1&pageSize=100", { auth: true });
  return response.items.map(normalizeEncontro);
}

export async function fetchDiscoveryPage(page = 1, city = "") {
  const query = new URLSearchParams({ page: String(page), pageSize: "50", upcomingOnly: "true" });
  if (city.trim()) query.set("city", city.trim());
  const response = await requestJson<EventListResponse>(`/api/events?${query}`, { auth: true });
  return { items: response.items.map(normalizeEncontro), page: response.page, totalPages: response.totalPages, totalItems: response.totalItems };
}

export async function fetchEncontroById(id: string) {
  const response = await requestJson<EventApiResponse>(`/api/events/${id}`, { auth: true });
  return normalizeEncontro(response);
}

export async function postEncontro(input: NovoEncontroInput) {
  const response = await requestJson<EventApiResponse>("/api/events", {
    auth: true,
    method: "POST",
    body: JSON.stringify(toEventPayload(input)),
  });

  return normalizeEncontro(response);
}

export async function joinEvent(id: string) {
  await requestJson<void>(`/api/events/${id}/join`, {
    auth: true,
    method: "POST",
  });
}

export async function cancelEvent(id: string, version: number) {
  await requestJson<void>(`/api/events/${id}/cancel`, {
    auth: true,
    method: "POST",
    body: JSON.stringify({ version }),
  });
}

export async function leaveEvent(id: string) {
  await requestJson<void>(`/api/events/${id}/join`, {
    auth: true,
    method: "DELETE",
  });
}

export async function fetchMyEvents() {
  const response = await requestJson<MyEventsApiResponse>("/api/events/mine", { auth: true });
  return {
    created: response.created.items.map(normalizeEncontro),
    joined: response.joined.items.map(normalizeEncontro),
  };
}

export async function fetchAvailableEventCategories(): Promise<string[]> {
  const result = await requestJson<{ categories: string[] }>("/api/events/filters");
  return Array.isArray(result.categories) ? result.categories : [];
}

export async function loginWithPassword(email: string, password: string) {
  const response = await requestJson<AuthTokenApiResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  return normalizeAuthPayload(response);
}

export async function authenticateGoogle(idToken: string, birthDate?: string): Promise<AuthPayload | null> {
  const response = await requestJson<AuthTokenApiResponse | { requiresBirthDate: true }>("/api/auth/google", {
    method: "POST", body: JSON.stringify({ idToken, birthDate }),
  });
  return "requiresBirthDate" in response ? null : normalizeAuthPayload(response);
}

export async function linkGoogle(idToken: string) {
  await requestJson<void>("/api/auth/google/link", { auth: true, method: "POST", body: JSON.stringify({ idToken }) });
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
}) {
  const response = await requestJson<AuthTokenApiResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return normalizeAuthPayload(response);
}

export async function requestPasswordReset(email: string) {
  await requestJson("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

export async function requestAccountDeletion(email: string) { return requestJson<{ message: string }>("/api/account/deletion/request", { method: "POST", body: JSON.stringify({ email }) }); }
export async function confirmAccountDeletion(code: string) { return requestJson<void>("/api/account/deletion/confirm", { method: "POST", body: JSON.stringify({ code }) }); }

export async function resetPassword(token: string, password: string) {
  await requestJson<void>("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
}

export async function fetchCurrentUser() {
  const response = await requestJson<UserProfileApiResponse>("/api/auth/me", { auth: true });
  return normalizeUser(response);
}

export async function updateCurrentUser(input: UpdateProfileInput) {
  const response = await requestJson<UserProfileApiResponse>("/api/auth/me", {
    auth: true,
    method: "PUT",
    body: JSON.stringify(input),
  });
  return normalizeUser(response);
}
