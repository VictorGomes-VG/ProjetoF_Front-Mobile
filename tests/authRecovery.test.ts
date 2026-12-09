import * as SecureStore from "expo-secure-store";
import { fetchCurrentUser, ApiError } from "../app/services/friendZoneApi";
import { initializeAuthSession, logout, useAuthSession } from "../app/data/authStore";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../app/data/encontrosStore", () => ({ resetEncontrosState: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({
  ApiError: class extends Error { status: number; constructor(message: string, code: number) { super(message); this.status = code; } },
  fetchCurrentUser: jest.fn(), revokeRemoteSession: jest.fn().mockResolvedValue(undefined), setApiAccessToken: jest.fn(),
}));
jest.mock("react", () => ({ useSyncExternalStore: jest.fn((_subscribe, snapshot) => snapshot()) }));

beforeEach(async () => {
  logout();
  await Promise.resolve();
  jest.clearAllMocks();
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue("saved-token");
});

test("network failure preserves the saved token and allows retry", async () => {
  jest.mocked(fetchCurrentUser).mockRejectedValue(new Error("Sem conexão"));
  await initializeAuthSession();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(useAuthSession()).toMatchObject({ accessToken: "saved-token", user: null, error: "Sem conexão" });
});

test("unauthorized response removes an invalid token", async () => {
  jest.mocked(fetchCurrentUser).mockRejectedValue(new ApiError("Sessão expirada", 401));
  await initializeAuthSession();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(useAuthSession().accessToken).toBeNull();
});

test("session restoration cannot restore a token after logout", async () => {
  let finish!: (value: string) => void;
  jest.mocked(SecureStore.getItemAsync).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const pending = initializeAuthSession();
  logout();
  finish("old-token");
  await pending;
  expect(fetchCurrentUser).not.toHaveBeenCalled();
  expect(useAuthSession().accessToken).toBeNull();
});
