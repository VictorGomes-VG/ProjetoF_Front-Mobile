import { eventWallTimeToDate } from "../app/utils/eventTimeZones";
import { getEventTimelineBucket } from "../app/utils/eventTimeline";
import { type Encontro } from "../app/data/mockEncontros";

test.each([
  ["America/Noronha", "2027-01-02T01:30:00.000Z"],
  ["America/Sao_Paulo", "2027-01-02T02:30:00.000Z"],
  ["America/Manaus", "2027-01-02T03:30:00.000Z"],
  ["America/Rio_Branco", "2027-01-02T04:30:00.000Z"],
])("wall time in %s converts across midnight", (zone, expected) => {
  expect(eventWallTimeToDate(new Date(2027, 0, 1, 23, 30), zone).toISOString()).toBe(expected);
});

test("history uses the server instant instead of the device timezone", () => {
  const event = { data: "2027-01-01", hora: "23:30", startsAtUtc: "2027-01-02T04:30:00Z", state: "scheduled" } as Encontro;
  expect(getEventTimelineBucket(event, new Date("2027-01-02T03:30:00Z"))).toBe("upcoming");
  expect(getEventTimelineBucket({ ...event, state: "cancelled" })).toBe("past");
});
