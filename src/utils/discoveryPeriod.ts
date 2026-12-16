export const discoveryPeriods = [
  { value: "upcoming", label: "Próximos", title: "Próximos rolês" },
  { value: "today", label: "Hoje", title: "Rolês de hoje" },
  { value: "tomorrow", label: "Amanhã", title: "Rolês de amanhã" },
  { value: "weekend", label: "Fim de semana", title: "Rolês do fim de semana" },
] as const;

export type DiscoveryPeriod = (typeof discoveryPeriods)[number]["value"];

export function localDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function addLocalDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function discoveryDateRange(period: DiscoveryPeriod, now: Date) {
  if (period === "upcoming") return { from: "", to: "" };
  const days = period === "tomorrow" ? 1 : period === "weekend" ? (6 - now.getDay()) % 7 : 0;
  // On Sunday include what's still happening today, not next weekend.
  const from = localDateKey(addLocalDays(now, now.getDay() === 0 && period === "weekend" ? 0 : days));
  const to = period === "weekend" && now.getDay() !== 0
    ? localDateKey(addLocalDays(now, days + 1))
    : from;
  return { from, to };
}

export function matchesDiscoveryDate(
  event: { data: string; startsAtUtc?: string; state?: string },
  now: Date,
  { from, to }: { from: string; to: string }
) {
  if (event.state === "cancelled" || event.state === "started") return false;
  const start = event.startsAtUtc ? Date.parse(event.startsAtUtc) : NaN;
  if (Number.isFinite(start) ? start <= now.getTime() : event.data < localDateKey(now)) return false;
  return (!from || event.data >= from) && (!to || event.data <= to);
}
