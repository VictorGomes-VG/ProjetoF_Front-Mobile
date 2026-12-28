import * as SecureStore from "../../src/platform/storage";
import { useSyncExternalStore } from "react";
import {
  ApiError,
  type AuthPayload,
  type UserProfile,
  type UpdateProfileInput,
  fetchCurrentUser,
  loginWithPassword,
  authenticateGoogle,
  registerUser,
  revokeRemoteSession,
  setApiAccessToken,
  updateCurrentUser,
} from "../services/friendZoneApi";
import { resetEncontrosState } from "./encontrosStore";
import { resetDiscovery } from "./discoveryStore";
import { resetDiscoveryFilters } from "./discoveryFilters";

type Listener = () => void;

type AuthState = {
  user: UserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
};

type RegisterInput = {
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
};

const listeners = new Set<Listener>();
const ACCESS_TOKEN_KEY = "friendszone.access_token";
const SESSION_TIMEOUT_MS = 8000;

let authState: AuthState = {
  user: null,
  accessToken: null,
  isLoading: false,
  isInitialized: false,
  error: null,
};
let pendingInitialization: Promise<void> | null = null;
let sessionVersion = 0;

function emitChange() {
  listeners.forEach((listener) => listener());
}

function setState(nextState: AuthState) {
  authState = nextState;
  emitChange();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return authState;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string) {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

async function persistAccessToken(nextAccessToken: string | null) {
  if (nextAccessToken) {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, nextAccessToken);
    return;
  }

  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
}

async function applySession(payload: AuthPayload | null) {
  sessionVersion++;
  pendingInitialization = null;
  resetEncontrosState();
  resetDiscovery();
  resetDiscoveryFilters();
  setApiAccessToken(payload?.accessToken ?? null);
  setState({
    user: payload?.user ?? null,
    accessToken: payload?.accessToken ?? null,
    isLoading: false,
    isInitialized: true,
    error: null,
  });
  await persistAccessToken(payload?.accessToken ?? null);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function useAuthSession() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export async function initializeAuthSession() {
  if (pendingInitialization) {
    return pendingInitialization;
  }

  const version = sessionVersion;
  let storedToken: string | null = null;
  pendingInitialization = (async () => {
    try {
      storedToken = await withTimeout(
        SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
        SESSION_TIMEOUT_MS,
        "A leitura da sessao demorou demais."
      );
      if (version !== sessionVersion) return;

      if (!storedToken) {
        setApiAccessToken(null);
        setState({
          ...authState,
          accessToken: null,
          user: null,
          error: null,
          isInitialized: true,
        });
        return;
      }

      setApiAccessToken(storedToken);
      const user = await withTimeout(
        fetchCurrentUser(),
        SESSION_TIMEOUT_MS,
        "A restauracao da sessao demorou demais."
      );
      if (version !== sessionVersion) return;
      setState({
        user,
        accessToken: storedToken,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    } catch (error) {
      if (version !== sessionVersion) return;
      const invalidToken = error instanceof ApiError && error.status === 401;
      const retainedToken = invalidToken ? null : storedToken;
      setApiAccessToken(retainedToken);
      if (invalidToken) await persistAccessToken(null);
      if (version !== sessionVersion) return;
      setState({
        user: null,
        accessToken: retainedToken,
        isLoading: false,
        isInitialized: true,
        error: getErrorMessage(error, "Não foi possível restaurar a sessão. Tente novamente."),
      });
    } finally {
      if (version === sessionVersion) pendingInitialization = null;
    }
  })();

  return pendingInitialization;
}

export async function login(email: string, password: string) {
  setState({
    ...authState,
    isLoading: true,
    error: null,
  });

  try {
    const payload = await loginWithPassword(email, password);
    await applySession(payload);
    return payload.user;
  } catch (error) {
    const message = getErrorMessage(error, "Nao foi possivel entrar.");
    setState({
      ...authState,
      isLoading: false,
      error: message,
      isInitialized: true,
    });
    throw error;
  }
}

export async function loginWithGoogleToken(idToken: string, birthDate?: string) {
  const payload = await authenticateGoogle(idToken, birthDate);
  if (!payload) return false;
  await applySession(payload);
  return true;
}

export async function register(input: RegisterInput) {
  setState({
    ...authState,
    isLoading: true,
    error: null,
  });

  try {
    const payload = await registerUser(input);
    await applySession(payload);
    return payload.user;
  } catch (error) {
    const message = getErrorMessage(error, "Nao foi possivel criar sua conta.");
    setState({
      ...authState,
      isLoading: false,
      error: message,
      isInitialized: true,
    });
    throw error;
  }
}

export async function refreshCurrentUser() {
  const version = sessionVersion;
  if (!authState.accessToken) {
    return null;
  }

  try {
    const user = await fetchCurrentUser();
    if (version !== sessionVersion) return null;
    setState({
      ...authState,
      user,
      error: null,
    });
    return user;
  } catch (error) {
    if (version !== sessionVersion) return null;
    if (error instanceof ApiError && error.status === 401) await applySession(null);
    else setState({ ...authState, error: getErrorMessage(error, "Não foi possível atualizar o perfil.") });
    throw error;
  }
}

export function logout() {
  const token = authState.accessToken;
  void applySession(null);
  if (token) void revokeRemoteSession(token).catch(() => {});
}

export async function saveProfile(input: UpdateProfileInput) {
  const sessionToken = authState.accessToken;
  const userId = authState.user?.id;
  if (!sessionToken || !userId) {
    throw new Error("Entre na sua conta para editar o perfil.");
  }

  const user = await updateCurrentUser(input);
  // A request started in a previous session must never replace the current user.
  if (authState.accessToken !== sessionToken || authState.user?.id !== userId) {
    throw new Error("Sua sessão mudou. Entre novamente para continuar.");
  }
  setState({ ...authState, user, error: null });
  return user;
}
