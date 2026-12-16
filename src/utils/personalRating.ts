export type PersonalRating = {
  average: number;
  count: number;
};

export function normalizePersonalRating(value: unknown): PersonalRating | null {
  if (!value || typeof value !== "object" || !("average" in value) || !("count" in value)) return null;
  const { average, count } = value;
  if (typeof average !== "number" || !Number.isFinite(average) || average < 1 || average > 5 ||
      typeof count !== "number" || !Number.isSafeInteger(count) || count < 1) return null;
  return { average, count };
}

export function getStarFills(rating: PersonalRating | null | undefined) {
  return Array.from({ length: 5 }, (_, index) => Math.min(1, Math.max(0, (rating?.average ?? 0) - index)));
}
