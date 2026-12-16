import { discoveryDateRange, matchesDiscoveryDate } from "../src/utils/discoveryPeriod";

const local = (day: number, hour = 12) => new Date(2027, 0, day, hour);

test.each([
  ["upcoming", 29, "", ""],
  ["today", 29, "2027-01-29", "2027-01-29"],
  ["tomorrow", 31, "2027-02-01", "2027-02-01"],
  ["weekend", 29, "2027-01-30", "2027-01-31"],
  ["weekend", 30, "2027-01-30", "2027-01-31"],
  ["weekend", 31, "2027-01-31", "2027-01-31"],
  ["weekend", 1, "2027-01-02", "2027-01-03"],
] as const)("%s for January %d has the expected local range", (period, day, from, to) => {
  expect(discoveryDateRange(period, local(day))).toEqual({ from, to });
});

test("today includes a future evening event even when its UTC date is tomorrow", () => {
  const now = local(29);
  const event = { data: "2027-01-29", startsAtUtc: "2027-01-30T02:00:00Z" };
  expect(matchesDiscoveryDate(event, now, discoveryDateRange("today", now))).toBe(true);
  expect(matchesDiscoveryDate(event, now, discoveryDateRange("tomorrow", now))).toBe(false);
});

test("excludes elapsed and inactive events but includes future events inside the range", () => {
  const now = local(29);
  const range = discoveryDateRange("weekend", now);
  const later = { data: "2027-01-30", startsAtUtc: local(30).toISOString() };
  expect(matchesDiscoveryDate(later, now, range)).toBe(true);
  expect(matchesDiscoveryDate({ ...later, startsAtUtc: now.toISOString() }, now, range)).toBe(false);
  expect(matchesDiscoveryDate({ ...later, state: "cancelled" }, now, range)).toBe(false);
  expect(matchesDiscoveryDate({ ...later, state: "started" }, now, range)).toBe(false);
  expect(matchesDiscoveryDate({ data: "2027-02-01" }, now, range)).toBe(false);
});
