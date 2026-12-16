import { getLocalMapsKey } from "../src/utils/googleMapsLocal";

test.each(["localhost", "127.0.0.1", "[::1]"])("permite chave de desenvolvimento em %s", (host) => {
  expect(getLocalMapsKey(host, "  web-test  ")).toBe("web-test");
});

test.each(["demo.example", "localhost.example", "192.168.1.10"])("não carrega o Google em %s", (host) => {
  expect(getLocalMapsKey(host, "web-test")).toBeUndefined();
});

test("mantém o provedor existente sem chave web", () => {
  expect(getLocalMapsKey("localhost", "")).toBeUndefined();
});
