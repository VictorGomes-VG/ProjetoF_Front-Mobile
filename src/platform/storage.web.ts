export async function getItemAsync(key: string) {
  return typeof window === "undefined" ? null : window.sessionStorage.getItem(key);
}
export async function setItemAsync(key: string, value: string) {
  window.sessionStorage.setItem(key, value);
}
export async function deleteItemAsync(key: string) {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(key);
}
