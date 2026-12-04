import { ApiError, cancelEvent, editEvent, fetchDiscoveryPage, fetchEncontroById, postEncontro, requestPasswordReset, resetPassword } from "../app/services/friendZoneApi";
import { type NovoEncontroInput } from "../app/data/mockEncontros";

afterEach(() => jest.restoreAllMocks());

test("reloading an event preserves the emoji saved by the API", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "volley", time: "18:00:00", pinEmoji: "🏐" }) } as Response);
  await expect(fetchEncontroById("volley")).resolves.toMatchObject({ id: "volley", pinEmoji: "🏐" });
});

test("national discovery sends city and page to the server and requests upcoming events", async () => {
  const network = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [], page: 2, totalPages: 3, totalItems: 110 }) } as Response);
  await expect(fetchDiscoveryPage(2, "Rio Branco")).resolves.toMatchObject({ page: 2, totalPages: 3, totalItems: 110 });
  const query = new URL(network.mock.calls[0][0] as string).searchParams;
  expect(query.get("city")).toBe("Rio Branco");
  expect(query.get("page")).toBe("2");
  expect(query.get("upcomingOnly")).toBe("true");
});

test("editing sends the original version and exposes conflicts without retrying", async () => {
  const network = jest.spyOn(global, "fetch").mockResolvedValue({ ok: false, status: 409, json: async () => ({ message: "O encontro mudou" }) } as Response);
  const input = { version: 3, title: "Café", description: "Amigos", date: "2027-01-01", time: "18:00:00", capacity: 6, address: "Praça", latitude: -23, longitude: -46 };
  await expect(editEvent("event-1", input)).rejects.toMatchObject({ status: 409 });
  expect(network).toHaveBeenCalledTimes(1);
  expect(network.mock.calls[0][1]).toMatchObject({ method: "PUT", body: JSON.stringify(input) });
});

test("cancellation sends the version to prevent stale writes", async () => {
  const network = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 204 } as Response);
  await cancelEvent("event-1", 7);
  expect(network.mock.calls[0][0]).toMatch(/\/events\/event-1\/cancel$/);
  expect(network.mock.calls[0][1]).toMatchObject({ method: "POST", body: JSON.stringify({ version: 7 }) });
});

test("creation sends selected capacity and preserves event state", async () => {
  const network = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => ({ time: "18:00:00", state: "scheduled", version: 1, startsAtUtc: "2027-01-01T21:00:00Z", timeZoneId: "America/Sao_Paulo" }) } as Response);
  const event = await postEncontro({ capacidade: 12, hora: "18:00", pinEmoji: "🏐" } as NovoEncontroInput);
  expect(JSON.parse(network.mock.calls[0][1]?.body as string).pinEmoji).toBe("🏐");
  expect(event.pinEmoji).toBe("📍");
  expect(JSON.parse(network.mock.calls[0][1]?.body as string).capacity).toBe(12);
  expect(event).toMatchObject({ state: "scheduled", version: 1, startsAtUtc: "2027-01-01T21:00:00Z" });
});

test("validation explains the field instead of hiding it behind a generic title", async () => {
  jest.spyOn(global, "fetch").mockResolvedValue({ ok: false, status: 400, json: async () => ({ title: "Validation failed", errors: { Password: ["Use uma senha de 10 caracteres."] } }) } as Response);
  await expect(resetPassword("code", "short")).rejects.toMatchObject({ message: "Use uma senha de 10 caracteres.", status: 400, name: "ApiError" });
  expect(ApiError.prototype).toBeInstanceOf(Error);
});

test("password recovery uses the existing unauthenticated endpoints", async () => {
  const network = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 204 } as Response);
  await requestPasswordReset("user@example.test");
  await resetPassword("code", "new-password");
  expect(network.mock.calls[0][0]).toMatch(/\/auth\/forgot-password$/);
  expect(network.mock.calls[1][0]).toMatch(/\/auth\/reset-password$/);
});
