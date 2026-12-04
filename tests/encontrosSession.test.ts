import { useEncontros, hydrateEncontros, resetEncontrosState, addEncontro, joinEncontro } from "../app/data/encontrosStore";
import { fetchEncontros, fetchEncontroById, postEncontro, joinEvent } from "../app/services/friendZoneApi";
import { type Encontro, type NovoEncontroInput } from "../app/data/mockEncontros";

jest.mock("../app/services/friendZoneApi", () => ({ fetchEncontros: jest.fn(), fetchEncontroById: jest.fn(), postEncontro: jest.fn(), joinEvent: jest.fn() }));
jest.mock("react", () => ({ useEffect: jest.fn(), useSyncExternalStore: jest.fn((_subscribe, snapshot) => snapshot()) }));

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(require("react").useSyncExternalStore).mockImplementation((_subscribe: unknown, snapshot: () => unknown) => snapshot());
  resetEncontrosState();
});

test("an old session cannot repopulate the store", async () => {
  let finish!: (items: Encontro[]) => void;
  jest.mocked(fetchEncontros).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const pending = hydrateEncontros();
  resetEncontrosState();
  finish([{ id: "old" } as Encontro]);
  await pending;
  expect(useEncontros()).toEqual([]);
});

test("API failures never create fake events", async () => {
  jest.mocked(fetchEncontros).mockRejectedValue(new Error("Offline"));
  await hydrateEncontros();
  expect(useEncontros()).toEqual([]);
  jest.mocked(postEncontro).mockRejectedValue(new Error("Offline"));
  await expect(addEncontro({} as NovoEncontroInput)).rejects.toThrow("Offline");
  expect(useEncontros()).toEqual([]);
});

test("confirmed participation reports refresh failure explicitly", async () => {
  jest.mocked(joinEvent).mockResolvedValue(undefined);
  jest.mocked(fetchEncontroById).mockRejectedValue(new Error("Offline"));
  await expect(joinEncontro("event")).rejects.toThrow("A ação foi confirmada");
  expect(joinEvent).toHaveBeenCalledTimes(1);
});
