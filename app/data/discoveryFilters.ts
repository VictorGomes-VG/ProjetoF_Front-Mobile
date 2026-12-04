import { useSyncExternalStore, type SetStateAction } from "react";
import { type EncontroPreco, type EncontroTipo } from "./mockEncontros";

type Filters = { tipoFiltro: "todos" | EncontroTipo; precoFiltro: "todos" | EncontroPreco; apenasComVaga: boolean; comunidadeFiltro: string[]; cidadeFiltro: string; dataInicioFiltro: string; dataFimFiltro: string; distanciaMaxKm: number | null };
const initial: Filters = { tipoFiltro: "todos", precoFiltro: "todos", apenasComVaga: false, comunidadeFiltro: [], cidadeFiltro: "", dataInicioFiltro: "", dataFimFiltro: "", distanciaMaxKm: null };
let filters = initial;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function snapshot() { return filters; }
export function resetDiscoveryFilters() { filters = { ...initial, comunidadeFiltro: [] }; listeners.forEach((listener) => listener()); }
export function useDiscoveryFilter<Key extends keyof Filters>(key: Key): [Filters[Key], (value: SetStateAction<Filters[Key]>) => void] {
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  return [state[key], (value) => {
    const next = typeof value === "function" ? (value as (previous: Filters[Key]) => Filters[Key])(filters[key]) : value;
    filters = { ...filters, [key]: next };
    if (filters.dataInicioFiltro && filters.dataFimFiltro && filters.dataInicioFiltro > filters.dataFimFiltro) {
      if (key === "dataInicioFiltro") filters.dataFimFiltro = "";
      else filters.dataInicioFiltro = "";
    }
    listeners.forEach((listener) => listener());
  }];
}
