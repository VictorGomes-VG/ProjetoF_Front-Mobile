export const eventTimeZones = [
  { id: "America/Noronha", label: "UTC−2 · Fernando de Noronha", offset: "-02:00" },
  { id: "America/Sao_Paulo", label: "UTC−3 · Brasília", offset: "-03:00" },
  { id: "America/Manaus", label: "UTC−4 · Manaus", offset: "-04:00" },
  { id: "America/Rio_Branco", label: "UTC−5 · Rio Branco", offset: "-05:00" },
] as const;

export function eventWallTimeToDate(value: Date, zone: string) {
  const offset = eventTimeZones.find((item) => item.id === zone)?.offset;
  if (!offset) return new Date(NaN);
  const date = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  const time = `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
  return new Date(`${date}T${time}:00${offset}`);
}
