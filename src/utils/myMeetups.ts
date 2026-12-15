import { type Encontro } from "../../app/data/mockEncontros";
import { getEventDateTime, getEventTimelineBucket } from "../../app/utils/eventTimeline";

export type MeuEncontro = Encontro & { status: "Criado por você" | "Confirmado" };

export function collectMyMeetups(created: Encontro[], joined: Encontro[]): MeuEncontro[] {
  const entries = new Map<string, MeuEncontro>();
  for (const item of joined) entries.set(item.id, { ...item, status: "Confirmado" });
  for (const item of created) entries.set(item.id, { ...item, status: "Criado por você" });
  return [...entries.values()];
}

export function splitMyMeetups(items: MeuEncontro[], now = new Date()) {
  const upcoming: MeuEncontro[] = [];
  const history: MeuEncontro[] = [];
  for (const item of items) {
    (getEventTimelineBucket(item, now) === "upcoming" ? upcoming : history).push(item);
  }
  const timestamp = (item: MeuEncontro) => {
    const time = getEventDateTime(item).getTime();
    return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
  };
  upcoming.sort((a, b) => timestamp(a) - timestamp(b));
  history.sort((a, b) => timestamp(b) - timestamp(a));
  return { upcoming, history };
}

export function getMyMeetupCode(item: Encontro) {
  return item.isOwner || item.isJoined ? item.codigo?.trim() || null : null;
}
