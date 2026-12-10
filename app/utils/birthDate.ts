export function parseBirthDate(value: string, today = new Date()): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText), month = Number(monthText), year = Number(yearText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  const limitYear = today.getUTCFullYear() - 18;
  const lastDay = new Date(Date.UTC(limitYear, today.getUTCMonth() + 1, 0)).getUTCDate();
  const limit = new Date(Date.UTC(limitYear, today.getUTCMonth(), Math.min(today.getUTCDate(), lastDay)));
  if (date > limit) return null;
  return `${yearText}-${monthText}-${dayText}`;
}
