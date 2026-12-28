import { authenticateGoogle, linkGoogle, setApiAccessToken } from "../app/services/friendZoneApi";

afterEach(() => { jest.restoreAllMocks(); setApiAccessToken(null); });

test("pede data para nova conta e envia o token somente no corpo", async () => {
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => ({ requiresBirthDate: true }) } as Response);
  await expect(authenticateGoogle("google-id-token")).resolves.toBeNull();
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toMatch(/\/api\/auth\/google$/);
  expect(options?.body).toBe(JSON.stringify({ idToken: "google-id-token" }));
});

test("vincula Google somente com sessão FriendZone", async () => {
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 204 } as Response);
  setApiAccessToken("friendzone-token");
  await linkGoogle("google-id-token");
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toMatch(/\/api\/auth\/google\/link$/);
  expect((options?.headers as Headers).get("Authorization")).toBe("Bearer friendzone-token");
});
