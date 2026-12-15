const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function getLocalMapsKey(hostname: string, value?: string): string | undefined {
  const key = value?.trim();
  return key && loopbackHosts.has(hostname.toLowerCase()) ? key : undefined;
}
