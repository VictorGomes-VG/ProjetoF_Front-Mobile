import { parseBirthDate } from "../app/utils/birthDate";

const today = new Date("2026-12-10T12:00:00Z");
test("accepts an adult born exactly 18 years ago", () => {
  expect(parseBirthDate("10/12/2008", today)).toBe("2008-12-10");
});
test("rejects minors and invalid or future dates", () => {
  expect(parseBirthDate("11/12/2008", today)).toBeNull();
  expect(parseBirthDate("31/02/1990", today)).toBeNull();
  expect(parseBirthDate("01/01/2030", today)).toBeNull();
});
test("handles leap dates consistently with the backend", () => {
  expect(parseBirthDate("29/02/2008", new Date("2026-02-28T12:00:00Z"))).toBeNull();
  expect(parseBirthDate("28/02/2008", new Date("2026-02-28T12:00:00Z"))).toBe("2008-02-28");
});
