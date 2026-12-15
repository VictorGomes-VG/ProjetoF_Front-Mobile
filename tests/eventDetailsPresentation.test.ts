import { formatEventSlot, getEventDetailsPresentation } from "../src/utils/eventDetailsPresentation";

const now = new Date("2026-12-15T23:00:00Z");
const meetup = { startsAtUtc: "2030-01-02T13:15:00Z", data: "2030-01-02", hora: "10:15:00", capacidade: 4, participantes: 3, isOwner: false, isJoined: false, isPrivate: false } as const;

test("a public visitor can join and a confirmed person gets directions even when the event fills up", () => {
  expect(getEventDetailsPresentation(meetup, now)).toMatchObject({ action: "join", availability: "1 vaga disponível" });
  expect(getEventDetailsPresentation({ ...meetup, participantes: 4 }, now)).toMatchObject({ action: "none", availability: "Encontro lotado" });
  expect(getEventDetailsPresentation({ ...meetup, participantes: 4, isJoined: true }, now)).toMatchObject({ action: "directions", isMember: true });
});

test("public visitors can preview directions even when full without changing participation", () => {
  expect(getEventDetailsPresentation(meetup, now)).toMatchObject({ action: "join", showVisitorDirections: true });
  expect(getEventDetailsPresentation({ ...meetup, participantes: 4 }, now)).toMatchObject({ action: "none", showVisitorDirections: true });
  expect(getEventDetailsPresentation({ ...meetup, isJoined: true }, now)).toMatchObject({ action: "directions", showVisitorDirections: false });
  expect(getEventDetailsPresentation({ ...meetup, state: "cancelled" }, now)).toMatchObject({ showVisitorDirections: false });
});

test("private details and directions are restricted to approved members and owners", () => {
  expect(getEventDetailsPresentation({ ...meetup, isPrivate: true }, now)).toMatchObject({ action: "request", locationVisible: false, isMember: false, showVisitorDirections: false });
  expect(getEventDetailsPresentation({ ...meetup, isPrivate: true, isOwner: true }, now)).toMatchObject({ action: "directions", locationVisible: true, isMember: true });
});

test("past encounters don't allow new participants and cancellation disables directions", () => {
  expect(getEventDetailsPresentation(meetup, new Date("2030-01-02T13:15:00Z"))).toMatchObject({ action: "none", started: true });
  expect(getEventDetailsPresentation({ ...meetup, state: "cancelled", isJoined: true }, now)).toMatchObject({ action: "none", cancelled: true });
});

test("the details show local event time without viewer time-zone conversion", () => {
  expect(formatEventSlot(meetup.data, meetup.hora)).toMatch(/2 de jan às 10:15/);
});
