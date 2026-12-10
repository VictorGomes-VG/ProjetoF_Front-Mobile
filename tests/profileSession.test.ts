import { register, saveProfile, logout, useAuthSession } from "../app/data/authStore";
import { registerUser, updateCurrentUser, type UserProfile } from "../app/services/friendZoneApi";
import { useSyncExternalStore } from "react";

jest.mock("expo-secure-store", () => ({ setItemAsync: jest.fn().mockResolvedValue(undefined), deleteItemAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../app/data/encontrosStore", () => ({ resetEncontrosState: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ ApiError: class extends Error {}, registerUser: jest.fn(), updateCurrentUser: jest.fn(), revokeRemoteSession: jest.fn().mockResolvedValue(undefined), setApiAccessToken: jest.fn() }));
jest.mock("react", () => ({ ...jest.requireActual("react"), useSyncExternalStore: jest.fn((_subscribe, snapshot) => snapshot()) }));
const user: UserProfile = { id: "user-1", fullName: "Marina", email: "marina@example.test", city: "São Paulo", bio: "Cinema", interests: ["Cinema"], plan: "starter", maxEventCapacity: 10 };
const input = { fullName: "Marina Silva", city: "Santos", bio: "Praia", interests: ["Corrida"] };
const apiRegister = jest.mocked(registerUser);
const apiUpdate = jest.mocked(updateCurrentUser);

beforeEach(async () => {
  jest.clearAllMocks();
  apiRegister.mockResolvedValue({ accessToken: "token-1", expiresAtUtc: "", user });
  await register({ ...user, password: "test-password", birthDate: "1990-01-01" });
});

test("saving replaces the profile with the server response and preserves the session", async () => {
  const response = { ...user, ...input };
  apiUpdate.mockResolvedValue(response);
  await expect(saveProfile(input)).resolves.toEqual(response);
  expect(apiUpdate).toHaveBeenCalledWith(input);
  expect(useAuthSession()).toMatchObject({ user: response, accessToken: "token-1" });
  expect(useSyncExternalStore).toHaveBeenCalled();
});

test("a failed update preserves the signed-in user", async () => {
  apiUpdate.mockRejectedValue(new Error("Sem conexão"));
  await expect(saveProfile(input)).rejects.toThrow("Sem conexão");
  expect(useAuthSession()).toMatchObject({ user, accessToken: "token-1" });
});

test("a late response cannot overwrite a new session", async () => {
  let resolve!: (profile: UserProfile) => void;
  apiUpdate.mockReturnValue(new Promise((done) => { resolve = done; }));
  const pending = saveProfile(input);
  apiRegister.mockResolvedValue({ accessToken: "token-2", expiresAtUtc: "", user: { ...user, id: "user-2" } });
  await register({ ...user, password: "test-password", birthDate: "1990-01-01" });
  resolve({ ...user, ...input });
  await expect(pending).rejects.toThrow("Sua sessão mudou");
  expect(useAuthSession().user?.id).toBe("user-2");
});

test("signed-out users cannot submit a profile update", async () => {
  logout();
  await Promise.resolve();
  await Promise.resolve();
  await expect(saveProfile(input)).rejects.toThrow("Entre na sua conta");
  expect(apiUpdate).not.toHaveBeenCalled();
});
