import { type Encontro } from "../../app/data/mockEncontros";
import { getEventDateTime, normalizeTime } from "../../app/utils/eventTimeline";

type DetailEvent = Pick<Encontro, "state" | "startsAtUtc" | "data" | "hora" | "isJoined" | "isOwner" | "isPrivate" | "capacidade" | "participantes">;

export function getEventDetailsPresentation(event: DetailEvent, now = new Date()) {
  const cancelled = event.state === "cancelled";
  const started = event.state === "started" || getEventDateTime(event).getTime() <= now.getTime();
  const unavailable = cancelled || started;
  const isMember = Boolean(event.isOwner || event.isJoined);
  const slots = Math.max(0, event.capacidade - event.participantes);
  const locationVisible = !event.isPrivate || isMember;
  const showVisitorDirections = !event.isPrivate && !isMember && !unavailable;
  const action = cancelled ? "none" : isMember ? "directions" : started ? "none" : event.isPrivate ? "request" : slots > 0 ? "join" : "none";
  const availability = cancelled ? "Encontro cancelado" : started ? "Encontro já iniciado" : slots === 0 ? "Encontro lotado" : slots === 1 ? "1 vaga disponível" : `${slots} vagas disponíveis`;
  return { action, unavailable, cancelled, started, isMember, slots, locationVisible, showVisitorDirections, availability } as const;
}

export function formatEventSlot(date: string, time: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return [date, time && normalizeTime(time)].filter(Boolean).join(" às ");
  // Display the organizer's local date and time; don't shift it to the viewer's zone.
  const local = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(local.getTime())) return `${date} às ${normalizeTime(time)}`;
  const shortDate = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(local);
  const firstUpper = shortDate.charAt(0).toLocaleUpperCase("pt-BR") + shortDate.slice(1);
  return `${firstUpper.replace(/\./g, "")} às ${normalizeTime(time)}`;
}
