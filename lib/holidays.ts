// Days the market is shut every year, so an empty day is not one you forgot to enter.
// Only fixed dates that are safe to assume. You can still enter a result on them, and it then shows as usual.
const HOLIDAYS: Record<string, { name: string; icon: string }> = {
  "12-25": { name: "Christmas Day", icon: "🎄" },
  "01-01": { name: "New Year's Day", icon: "🎉" },
};

// `key` is a date like "2026-12-25". Returns undefined for an ordinary day.
export const holidayOn = (key: string): { name: string; icon: string } | undefined => HOLIDAYS[key.slice(5)];
