import { useEffect, useSyncExternalStore } from "react";
import { cancelEvent, editEvent, type EditEventInput, fetchEncontroById, fetchEncontros, joinEvent, leaveEvent, postEncontro } from "../services/friendZoneApi";
import { type Encontro, type NovoEncontroInput } from "./mockEncontros";
import { loadDiscovery, updateDiscoveryEvent } from "./discoveryStore";

type Listener = () => void;

type EncontrosState = {
  items: Encontro[];
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  source: "api" | "mock";
};

const listeners = new Set<Listener>();

let encontrosState: EncontrosState = {
  items: [],
  isLoading: false,
  isInitialized: false,
  error: null,
  source: "api",
};

let pendingHydration: Promise<void> | null = null;
let sessionVersion = 0;
let requestVersion = 0;

function emitChange() {
  listeners.forEach((listener) => listener());
}

function setState(nextState: EncontrosState) {
  encontrosState = nextState;
  emitChange();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return encontrosState;
}

function sortEncontros(items: Encontro[]) {
  return [...items].sort((left, right) => {
    const leftKey = `${left.data}T${normalizeHora(left.hora)}`;
    const rightKey = `${right.data}T${normalizeHora(right.hora)}`;
    return leftKey.localeCompare(rightKey);
  });
}

function normalizeHora(hora: string) {
  return hora.length >= 5 ? hora.slice(0, 5) : hora;
}

function upsertEncontro(item: Encontro) {
  updateDiscoveryEvent(item);
  const items = sortEncontros([item, ...encontrosState.items.filter((current) => current.id !== item.id)]);
  setState({
    ...encontrosState,
    items,
    isInitialized: true,
  });
}

export async function hydrateEncontros(force = false) {
  if (pendingHydration && !force) {
    return pendingHydration;
  }

  const session = sessionVersion;
  const request = ++requestVersion;
  setState({
    ...encontrosState,
    isLoading: true,
    error: null,
  });

  pendingHydration = (async () => {
    try {
      const items = await fetchEncontros();
      if (session !== sessionVersion || request !== requestVersion) return;
      setState({
        items: sortEncontros(items),
        isLoading: false,
        isInitialized: true,
        error: null,
        source: "api",
      });
    } catch (error) {
      if (session !== sessionVersion || request !== requestVersion) return;
      const message = error instanceof Error ? error.message : "Nao foi possivel carregar os encontros.";
      setState({
        ...encontrosState,
        isLoading: false,
        isInitialized: true,
        error: message,
        source: "api",
      });
    } finally {
      if (session === sessionVersion && request === requestVersion) pendingHydration = null;
    }
  })();

  return pendingHydration;
}

export async function loadEncontroById(id: string) {
  return refreshEncontro(id);
}

export function useEncontros() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!snapshot.isInitialized && !snapshot.isLoading) {
      void hydrateEncontros();
    }
  }, [snapshot.isInitialized, snapshot.isLoading]);

  return snapshot.items;
}

export function useEncontrosStatus() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!snapshot.isInitialized && !snapshot.isLoading) {
      void hydrateEncontros();
    }
  }, [snapshot.isInitialized, snapshot.isLoading]);

  return {
    isLoading: snapshot.isLoading,
    isInitialized: snapshot.isInitialized,
    error: snapshot.error,
    source: snapshot.source,
  };
}

export async function addEncontro(input: NovoEncontroInput) {
    const session = sessionVersion;
    const novoEncontro = await postEncontro(input);
    if (session !== sessionVersion) throw new Error("Sua sessão mudou. Atualize os encontros.");
    setState({
      ...encontrosState,
      items: sortEncontros([novoEncontro, ...encontrosState.items.filter((item) => item.id !== novoEncontro.id)]),
      source: "api",
      error: null,
      isInitialized: true,
    });

    void loadDiscovery();
    return novoEncontro;
}

export async function refreshEncontro(id: string) {
  const session = sessionVersion;
  try {
    const encontro = await fetchEncontroById(id);
    if (session !== sessionVersion) return null;
    upsertEncontro(encontro);
    return encontro;
  } catch (error) {
    if (session === sessionVersion) setState({ ...encontrosState, error: error instanceof Error ? error.message : "Não foi possível atualizar o encontro." });
    return null;
  }
}

export async function joinEncontro(id: string) {
  const session = sessionVersion;
  await joinEvent(id);
  return refreshParticipation(id, session);
}

export async function leaveEncontro(id: string) {
  const session = sessionVersion;
  await leaveEvent(id);
  return refreshParticipation(id, session);
}

export async function cancelEncontro(id: string, version: number) {
  const session = sessionVersion;
  await cancelEvent(id, version);
  return refreshParticipation(id, session);
}

export async function editEncontro(id: string, input: EditEventInput) {
  const session = sessionVersion;
  const encontro = await editEvent(id, input);
  if (session !== sessionVersion) throw new Error("Sua sessão mudou. Reabra o encontro.");
  upsertEncontro(encontro);
  return encontro;
}

async function refreshParticipation(id: string, session: number) {
  if (session !== sessionVersion) throw new Error("Sua sessão mudou. Atualize os encontros.");
  const encontro = await refreshEncontro(id);
  if (!encontro) throw new Error("A ação foi confirmada, mas não foi possível atualizar os dados. Reabra o encontro antes de tentar novamente.");
  return encontro;
}

export function resetEncontrosState() {
  sessionVersion++;
  requestVersion++;
  pendingHydration = null;
  setState({
    items: [],
    isLoading: false,
    isInitialized: false,
    error: null,
    source: "api",
  });
}
