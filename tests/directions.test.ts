import { googleMapsDirectionsUrl } from "../src/utils/directions";

test("directions use the exact event coordinates without setting origin or transport", () => {
  const url = new URL(googleMapsDirectionsUrl(-23.5606, -46.6614)!);
  expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
  expect(url.searchParams.get("api")).toBe("1");
  expect(url.searchParams.get("destination")).toBe("-23.5606,-46.6614");
  expect(url.searchParams.has("origin")).toBe(false);
  expect(url.searchParams.has("travelmode")).toBe(false);
});

test.each([[NaN, -46], [-23, Infinity], [91, -46], [-23, -181], [null, -46], [-23, undefined]])(
  "invalid coordinates are not sent to Google Maps: %s, %s",
  (latitude, longitude) => expect(googleMapsDirectionsUrl(latitude as number, longitude as number)).toBeNull()
);

test("valid coordinates on the equator and prime meridian are accepted", () => {
  expect(googleMapsDirectionsUrl(0, 0)).toContain("destination=0%2C0");
});
