import { act, create, type ReactTestRenderer } from "react-test-renderer";
import EventEmojiPicker, { eventPinEmojis } from "../app/components/EventEmojiPicker";

test("choosing a pin emoji updates selection and preview", async () => {
  const onChange = jest.fn();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<EventEmojiPicker value="📍" onChange={onChange} />); });
  expect(eventPinEmojis).toHaveLength(24);
  expect(new Set(eventPinEmojis).size).toBe(24);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Usar emoji 🏐" }).props.onPress());
  expect(onChange).toHaveBeenCalledWith("🏐");
  await act(async () => screen.update(<EventEmojiPicker value="🏐" onChange={onChange} />));
  expect(screen.root.findByProps({ accessibilityLabel: "Usar emoji 🏐" }).props.accessibilityState.selected).toBe(true);
  expect(screen.root.findByProps({ accessibilityLabel: "Prévia do pin 🏐" })).toBeTruthy();
  await act(async () => screen.unmount());
});

test("the native keyboard can provide an emoji outside the suggestions", async () => {
  const onChange = jest.fn();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<EventEmojiPicker value="📍" onChange={onChange} />); });
  const input = screen.root.findByProps({ accessibilityLabel: "Emoji do pin" });
  expect(input.props.selectTextOnFocus).toBe(true);
  await act(async () => input.props.onChangeText("🧑🏽‍🚀"));
  expect(onChange).toHaveBeenCalledWith("🧑🏽‍🚀");
  await act(async () => screen.update(<EventEmojiPicker value="🧑🏽‍🚀" onChange={onChange} />));
  expect(screen.root.findByProps({ accessibilityLabel: "Prévia do pin 🧑🏽‍🚀" })).toBeTruthy();
  expect(screen.root.findAllByProps({ accessibilityRole: "alert" })).toHaveLength(0);
  await act(async () => screen.update(<EventEmojiPicker value="🦦☕" onChange={onChange} />));
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toContain("apenas um emoji");
  await act(async () => screen.unmount());
});
