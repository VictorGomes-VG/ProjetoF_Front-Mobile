import { resetDiscoveryFilters, useDiscoveryFilter } from "../app/data/discoveryFilters";
jest.mock("react", () => ({ useSyncExternalStore: jest.fn((_subscribe, snapshot) => snapshot()) }));
beforeEach(resetDiscoveryFilters);
test("two consumers share filters and reset clears session preferences", () => {
  useDiscoveryFilter("tipoFiltro")[1]("esporte");
  expect(useDiscoveryFilter("tipoFiltro")[0]).toBe("esporte");
  resetDiscoveryFilters();
  expect(useDiscoveryFilter("tipoFiltro")[0]).toBe("todos");
});
test("changing either date cannot leave an inverted interval", () => {
  useDiscoveryFilter("dataFimFiltro")[1]("2030-01-01");
  useDiscoveryFilter("dataInicioFiltro")[1]("2030-01-02");
  expect(useDiscoveryFilter("dataFimFiltro")[0]).toBe("");
  useDiscoveryFilter("dataFimFiltro")[1]("2029-12-31");
  expect(useDiscoveryFilter("dataInicioFiltro")[0]).toBe("");
});
