import { confirmAttendance, getAttendance, removeEventParticipant, restoreEventParticipant, setApiAccessToken } from "../app/services/friendZoneApi";

test("attendance and participant actions use authenticated event endpoints", async () => {
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ confirmed: false, word: null, wordPending: false }) } as Response).mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ confirmed: true, word: "amizade", wordPending: false }) } as Response).mockResolvedValue({ ok: true, status: 204 } as Response);
  try {
    setApiAccessToken("test-token");
    await expect(getAttendance("event-1")).resolves.toEqual({ confirmed: false, word: null, wordPending: false });
    await expect(confirmAttendance("event-1")).resolves.toEqual({ confirmed: true, word: "amizade", wordPending: false });
    await removeEventParticipant("event-1", "user-1");
    await restoreEventParticipant("event-1", "user-1");
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/events\/event-1\/attendance\/confirm$/);
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/attendance\/participants\/user-1$/);
    expect(fetchMock.mock.calls[3][0]).toMatch(/\/attendance\/removed\/user-1$/);
    expect((fetchMock.mock.calls[1][1]?.headers as Headers).get("Authorization")).toBe("Bearer test-token");
  } finally { fetchMock.mockRestore(); setApiAccessToken(null); }
});
