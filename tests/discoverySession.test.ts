import { loadDiscovery, resetDiscovery, searchDiscoveryCity, useDiscovery } from "../app/data/discoveryStore";
import { fetchDiscoveryPage } from "../app/services/friendZoneApi";
import { type Encontro } from "../app/data/mockEncontros";

jest.mock("../app/services/friendZoneApi", () => ({ fetchDiscoveryPage: jest.fn() }));
jest.mock("react", () => ({ useEffect: jest.fn(), useSyncExternalStore: jest.fn((_subscribe, snapshot) => snapshot()) }));
const api = jest.mocked(fetchDiscoveryPage);
const event = { id: "first", data: "2030-01-01", hora: "18:00" } as Encontro;
beforeEach(() => { jest.clearAllMocks(); resetDiscovery(); });

test("pages append and deduplicate events", async () => {
  api.mockResolvedValueOnce({ items: [event], page: 1, totalItems: 2, totalPages: 2 });
  await loadDiscovery();
  api.mockResolvedValueOnce({ items: [event, { ...event, id: "second" }], page: 2, totalItems: 2, totalPages: 2 });
  await loadDiscovery(true);
  expect(useDiscovery().items.map((item) => item.id)).toEqual(["first", "second"]);
  expect(api).toHaveBeenLastCalledWith(2, "");
});

test("a response from a previous city cannot replace the current search", async () => {
  let finish!: (value: Awaited<ReturnType<typeof fetchDiscoveryPage>>) => void;
  api.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
  const old = loadDiscovery();
  api.mockResolvedValueOnce({ items: [], page: 1, totalPages: 1, totalItems: 0 });
  searchDiscoveryCity("Manaus");
  await Promise.resolve();
  finish({ items: [event], page: 1, totalPages: 1, totalItems: 1 });
  await old;
  expect(useDiscovery()).toMatchObject({ city: "Manaus", items: [] });
  expect(api).toHaveBeenLastCalledWith(1, "Manaus");
});

test("logout invalidates a pending page", async () => {
  let finish!: (value: Awaited<ReturnType<typeof fetchDiscoveryPage>>) => void;
  api.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
  const pending = loadDiscovery();
  resetDiscovery();
  finish({ items: [event], page: 1, totalPages: 1, totalItems: 1 });
  await pending;
  expect(useDiscovery().items).toEqual([]);
});

test("failed refresh retries the first page instead of advancing pagination", async () => {
  api.mockResolvedValueOnce({ items: [event], page: 1, totalPages: 3, totalItems: 3 });
  await loadDiscovery();
  api.mockRejectedValueOnce(new Error("Sem conexão"));
  await loadDiscovery();
  expect(useDiscovery()).toMatchObject({ page: 1, failedMore: false, error: "Sem conexão" });
  api.mockResolvedValueOnce({ items: [event], page: 1, totalPages: 3, totalItems: 3 });
  await loadDiscovery(useDiscovery().failedMore);
  expect(api).toHaveBeenLastCalledWith(1, "");
});
