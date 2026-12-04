import { type Encontro } from "../data/mockEncontros";
import { getEventTimelineBucket } from "./eventTimeline";

export type ProfileStats = {
  createdCount: number;
  joinedCount: number;
  upcomingCount: number;
  historyCount: number;
  averageRating: number;
  totalRatings: number;
};

export function calculateProfileStats(events: { created: Encontro[]; joined: Encontro[] }, now = new Date()): ProfileStats {
  const created = Array.from(new Map(events.created.map((event) => [event.id, event])).values());
  const joined = Array.from(new Map(events.joined.map((event) => [event.id, event])).values());
  const all = Array.from(new Map([...joined, ...created].map((event) => [event.id, event])).values());
  const totalRatings = created.reduce((sum, event) => sum + event.totalAvaliacoes, 0);
  const weightedRating = created.reduce((sum, event) => sum + event.nota * event.totalAvaliacoes, 0);
  const upcomingCount = all.filter((event) => getEventTimelineBucket(event, now) === "upcoming").length;
  return {
    createdCount: created.length,
    joinedCount: joined.length,
    upcomingCount,
    historyCount: all.length - upcomingCount,
    totalRatings,
    averageRating: totalRatings > 0 ? weightedRating / totalRatings : 0,
  };
}

export function getProfileInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return [parts[0], ...(parts.length > 1 ? [parts[parts.length - 1]] : [])]
    .map((part) => Array.from(part)[0]).join("").toLocaleUpperCase("pt-BR");
}
