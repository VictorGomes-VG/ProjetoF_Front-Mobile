import pattern from "../data/emojiPattern.json";

const emoji = new RegExp(`^(?:${pattern})$`);
export function isSingleEventEmoji(value: string) {
  return value.length > 0 && value.length <= 64 && !value.includes("\n") && !value.includes("\r") && emoji.test(value);
}
