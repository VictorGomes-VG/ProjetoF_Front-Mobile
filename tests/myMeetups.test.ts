import { encontrosMock, type Encontro } from "../app/data/mockEncontros";
import { collectMyMeetups, getMyMeetupCode, splitMyMeetups } from "../src/utils/myMeetups";

function item(id: string, startsAtUtc: string, extras: Partial<Encontro> = {}): Encontro {
  return { ...encontrosMock[0], id, startsAtUtc, ...extras };
}

describe("my meetups agenda", () => {
  it("de-duplicates events with host status taking precedence", () => {
    const meetup = item("both", "2027-01-02T02:00:00Z");
    expect(collectMyMeetups([{ ...meetup, isOwner: true }], [{ ...meetup, isJoined: true }])).toEqual([
      expect.objectContaining({ id: "both", status: "Criado por você", isOwner: true }),
    ]);
  });

  it("puts the earliest scheduled meetup first and keeps past, started and cancelled meetings in history", () => {
    const now = new Date("2027-01-02T00:00:00Z");
    const result = splitMyMeetups(collectMyMeetups([
      item("later", "2027-01-03T02:00:00Z"),
      item("cancelled", "2027-01-03T03:00:00Z", { state: "cancelled" }),
      item("past", "2027-01-01T02:00:00Z"),
    ], [
      item("next", "2027-01-02T02:00:00Z", { isJoined: true }),
      item("started", "2027-01-02T02:00:00Z", { state: "started" }),
    ]), now);
    expect(result.upcoming.map(({ id }) => id)).toEqual(["next", "later"]);
    expect(result.history.map(({ id }) => id)).toEqual(["cancelled", "started", "past"]);
  });

  it("does not show an accidentally returned code to users who are neither owners nor confirmed participants", () => {
    const meetup = item("private", "2027-01-02T02:00:00Z", { isPrivate: true, codigo: "  ABC123  ", isOwner: false, isJoined: false });
    expect(getMyMeetupCode(meetup)).toBeNull();
    expect(getMyMeetupCode({ ...meetup, isOwner: true })).toBe("ABC123");
    expect(getMyMeetupCode({ ...meetup, isJoined: true })).toBe("ABC123");
    expect(getMyMeetupCode({ ...meetup, isJoined: true, codigo: " " })).toBeNull();
  });
});
