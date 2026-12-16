import { type Encontro } from "../data/mockEncontros";

export type EventTimelineBucket = "upcoming" | "past";

export function getEventDateTime(encontro: Pick<Encontro, "startsAtUtc" | "data" | "hora">) {
  if (encontro.startsAtUtc) return new Date(encontro.startsAtUtc);
  return new Date(`${encontro.data}T${normalizeTime(encontro.hora)}:00`);
}

export function getEventTimelineBucket(encontro: Encontro, now = new Date()): EventTimelineBucket {
  if (encontro.state === "cancelled" || encontro.state === "started") return "past";
  return getEventDateTime(encontro).getTime() >= now.getTime() ? "upcoming" : "past";
}

export function normalizeTime(hora: string) {
  return hora.length >= 5 ? hora.slice(0, 5) : "00:00";
}
