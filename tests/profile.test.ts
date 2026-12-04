import { calculateProfileStats, getProfileInitials } from "../app/utils/profile";
import { type Encontro } from "../app/data/mockEncontros";

const now = new Date("2026-10-08T12:00:00");
function event(id: string, data: string, nota = 0, totalAvaliacoes = 0): Encontro {
  return { id, data, hora: "12:00", nota, totalAvaliacoes } as Encontro;
}

test("agenda and history count each event once, including events organized and joined", () => {
  const shared = event("shared", "2026-10-09", 4, 3);
  const old = event("old", "2026-10-07", 2, 1);
  const stats = calculateProfileStats({ created: [shared, old, shared], joined: [shared, event("joined", "2026-10-10", 5, 100)] }, now);
  expect(stats).toEqual({ createdCount: 2, joinedCount: 2, upcomingCount: 2, historyCount: 1, totalRatings: 4, averageRating: 3.5 });
});

test("an empty profile has no fabricated rating", () => {
  expect(calculateProfileStats({ created: [], joined: [] }, now)).toEqual({ createdCount: 0, joinedCount: 0, upcomingCount: 0, historyCount: 0, totalRatings: 0, averageRating: 0 });
});

test("an event at the current time still belongs to the agenda", () => {
  expect(calculateProfileStats({ created: [event("now", "2026-10-08")], joined: [] }, now).upcomingCount).toBe(1);
});

test.each([["  João da Silva  ", "JS"], ["Marina", "M"], ["   ", "?"]])("initials for %s", (name, expected) => {
  expect(getProfileInitials(name)).toBe(expected);
});
