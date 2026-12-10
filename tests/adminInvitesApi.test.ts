import { getAdminCapabilities, inviteUser, setApiAccessToken } from "../app/services/friendZoneApi";

test("admin capabilities and invitations use the authenticated API", async () => {
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ canInvite: true }) } as Response).mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: "invite-1" }) } as Response);
  try {
    setApiAccessToken("test-token");
    await expect(getAdminCapabilities()).resolves.toEqual({ canInvite: true });
    await expect(inviteUser("friend@example.test")).resolves.toEqual({ id: "invite-1" });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/admin\/capabilities$/);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/admin\/invites$/);
    expect(fetchMock.mock.calls[1][1]?.body).toBe(JSON.stringify({ email: "friend@example.test" }));
    expect((fetchMock.mock.calls[1][1]?.headers as Headers).get("Authorization")).toBe("Bearer test-token");
  } finally { fetchMock.mockRestore(); setApiAccessToken(null); }
});
