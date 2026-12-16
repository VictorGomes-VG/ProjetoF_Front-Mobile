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
test("quick periods replace custom dates without resetting the selected category", () => {
  useDiscoveryFilter("dataInicioFiltro")[1]("2030-01-02");
  useDiscoveryFilter("dataFimFiltro")[1]("2030-01-03");
  useDiscoveryFilter("tipoFiltro")[1]("cafe");
  useDiscoveryFilter("periodoFiltro")[1]("weekend");
  expect(useDiscoveryFilter("periodoFiltro")[0]).toBe("weekend");
  expect(useDiscoveryFilter("dataInicioFiltro")[0]).toBe("");
  expect(useDiscoveryFilter("dataFimFiltro")[0]).toBe("");
  expect(useDiscoveryFilter("tipoFiltro")[0]).toBe("cafe");
  useDiscoveryFilter("dataInicioFiltro")[1]("2030-01-05");
  expect(useDiscoveryFilter("periodoFiltro")[0]).toBe("upcoming");
  resetDiscoveryFilters();
  expect(useDiscoveryFilter("dataInicioFiltro")[0]).toBe("");
});
