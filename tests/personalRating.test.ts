import { getStarFills, normalizePersonalRating } from "../src/utils/personalRating";

describe("personal reputation", () => {
  test("five stars are fully filled for a perfect rating", () => {
    const rating = normalizePersonalRating({ average: 5, count: 8 });
    expect(getStarFills(rating)).toEqual([1, 1, 1, 1, 1]);
  });

  test("a fractional rating fills only the corresponding part of the last star", () => {
    const rating = normalizePersonalRating({ average: 4.5, count: 1 });
    expect(getStarFills(rating)).toEqual([1, 1, 1, 1, 0.5]);
  });

  test.each([null, undefined, {}, { rating: 5, totalRatings: 8 },
    { average: 5, count: 0 }, { average: Infinity, count: 2 },
    { average: 6, count: 1 }, { average: 4, count: 1.5 },
  ])("does not show a reputation for absent or invalid rating data: %j", (value) => {
    expect(normalizePersonalRating(value)).toBeNull();
    expect(getStarFills(normalizePersonalRating(value))).toEqual([0, 0, 0, 0, 0]);
  });
});
