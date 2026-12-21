/** Calendar dates are compared in UTC; callers supply today's date in club time. */
export function birthdayDetails(birthDate: string | null, today: string) {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [birthYear, month, day] = birthDate.split("-").map(Number);
  const original = new Date(Date.UTC(birthYear, month - 1, day));
  if (original.toISOString().slice(0, 10) !== birthDate) return null;
  const year = Number(today.slice(0, 4));
  const todayTime = new Date(today + "T00:00:00Z").getTime();
  function occurrence(inYear: number) {
    // In non-leap years, show leap-day birthdays on the last day of February.
    const lastDay = new Date(Date.UTC(inYear, month, 0)).getUTCDate();
    return Date.UTC(inYear, month - 1, Math.min(day, lastDay));
  }
  let nextTime = occurrence(year);
  if (nextTime < todayTime) nextTime = occurrence(year + 1);
  return {
    label: birthDate.slice(8, 10) + "." + birthDate.slice(5, 7) + ".",
    daysAway: Math.round((nextTime - todayTime) / 86400000),
    nextDate: new Date(nextTime).toISOString().slice(0, 10),
  };
}
