import { Alert } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import LegacyAttendanceWord from "../app/components/LegacyAttendanceWord";
import { setLegacyAttendanceWord } from "../app/services/friendZoneApi";

jest.mock("../app/services/friendZoneApi", () => ({ setLegacyAttendanceWord: jest.fn() }));

test("the host can define a word for a legacy event", async () => {
  const save = jest.mocked(setLegacyAttendanceWord);
  save.mockResolvedValueOnce({ word: "amizade" });
  const onSaved = jest.fn();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<LegacyAttendanceWord eventId="event-1" onSaved={onSaved} />); });
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Palavra do encontro" }).props.onChangeText("amizade"));
  await act(async () => screen.root.findByProps({ accessibilityRole: "button" }).props.onPress());
  expect(save).toHaveBeenCalledWith("event-1", "amizade");
  expect(onSaved).toHaveBeenCalledTimes(1);
  await act(async () => screen.unmount());
});

test("a word with spaces cannot be submitted", async () => {
  const save = jest.mocked(setLegacyAttendanceWord); save.mockClear();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<LegacyAttendanceWord eventId="event-1" onSaved={jest.fn()} />); });
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Palavra do encontro" }).props.onChangeText("duas palavras"));
  await act(async () => screen.root.findByProps({ accessibilityRole: "button" }).props.onPress());
  expect(save).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalled();
  alert.mockRestore();
  await act(async () => screen.unmount());
});
