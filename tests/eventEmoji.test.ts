import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isSingleEventEmoji } from "../app/utils/eventEmoji";
import pattern from "../app/data/emojiPattern.json";

test.each(["🦦", "🪿", "🫩", "🥹", "🧑🏽‍🚀", "👨‍👩‍👧‍👦", "🇧🇷", "🏳️‍🌈", "🏴‍☠️", "1️⃣", "👍🏿", "❤️", "☕", "©️", "🫱🏻‍🫲🏿", "🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}"])("accepts one complete emoji %s", (value) => {
  expect(isSingleEventEmoji(value)).toBe(true);
});

test.each(["", "hello", "1", "#", " ", "🏐☕", "a🏐", "🏐a", "🏐\n", "🏐\r", "🏐 ", "\u200D", "\uFE0F", "🇧", "🏐".repeat(65)])("rejects text, fragments or multiple emojis %j", (value) => {
  expect(isSingleEventEmoji(value)).toBe(false);
});

const backendPatternPath = resolve(process.cwd(), "../ProjetoF_Backend/Domain/ProjetoF.Domain/Policies/EmojiPattern.txt");
(existsSync(backendPatternPath) ? test : test.skip)("API and app use the same Unicode emoji pattern", () => {
  const backend = readFileSync(backendPatternPath, "utf8").trim();
  expect(pattern).toBe(backend);
});
