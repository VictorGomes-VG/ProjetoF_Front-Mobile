import { useEffect, useSyncExternalStore } from "react";
import { fetchDiscoveryPage } from "../services/friendZoneApi";
import { type Encontro } from "./mockEncontros";

type State = { items: Encontro[]; city: string; page: number; totalPages: number; totalItems: number; loading: boolean; initialized: boolean; error: string | null; failedMore: boolean };
const initial: State = { items: [], city: "", page: 0, totalPages: 1, totalItems: 0, loading: false, initialized: false, error: null, failedMore: false };
let state = initial;
let generation = 0;
const listeners = new Set<() => void>();
function publish(next: State) { state = next; listeners.forEach((listener) => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function snapshot() { return state; }

export function resetDiscovery() { generation++; publish({ ...initial }); }
export function updateDiscoveryEvent(event: Encontro) {
  if (!state.items.some((item) => item.id === event.id)) return;
  const wasLoading = state.loading;
  generation++;
  const removed = event.state === "cancelled" || event.state === "started";
  publish({ ...state, loading: false, items: removed ? state.items.filter((item) => item.id !== event.id) : state.items.map((item) => item.id === event.id ? event : item), totalItems: removed ? Math.max(0, state.totalItems - 1) : state.totalItems });
  if (wasLoading) void loadDiscovery();
}
export async function loadDiscovery(more = false) {
  if (more && (state.loading || state.page >= state.totalPages)) return;
  const version = more ? generation : ++generation;
  const page = more ? state.page + 1 : 1;
  const city = state.city;
  publish({ ...state, loading: true, error: null });
  try {
    const result = await fetchDiscoveryPage(page, city);
    if (version !== generation) return;
    const previous = more ? state.items : [];
    const items = [...new Map([...previous, ...result.items].map((item) => [item.id, item])).values()];
    publish({ ...state, ...result, items, loading: false, initialized: true, error: null });
  } catch (cause) {
    if (version === generation) publish({ ...state, loading: false, initialized: true, failedMore: more, error: cause instanceof Error ? cause.message : "Não foi possível buscar encontros." });
  }
}
export function searchDiscoveryCity(city: string) {
  generation++;
  publish({ ...initial, city: city.trim() });
  void loadDiscovery();
}
export function useDiscovery() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { if (!current.initialized && !current.loading) void loadDiscovery(); }, [current.initialized, current.loading]);
  return current;
}
