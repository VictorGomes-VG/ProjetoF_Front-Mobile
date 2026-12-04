import { setApiAccessToken, updateCurrentUser } from "../app/services/friendZoneApi";

test("profile updates use the authenticated PUT endpoint and normalize the server response", async () => {
  const input = { fullName: "Marina", city: "Santos", bio: "Cinema", interests: ["Cinema"] };
  const response = { id: "1", email: "marina@example.test", plan: "starter", maxEventCapacity: 10, ...input };
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200, json: async () => response } as Response);
  try {
    setApiAccessToken("test-token");
    await expect(updateCurrentUser(input)).resolves.toEqual(response);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/auth\/me$/);
    expect(options?.method).toBe("PUT");
    expect(options?.body).toBe(JSON.stringify(input));
    expect((options?.headers as Headers).get("Authorization")).toBe("Bearer test-token");
  } finally {
    fetchMock.mockRestore();
    setApiAccessToken(null);
  }
});
