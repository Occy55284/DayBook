// Days the market is shut every year, so an empty day is not one you forgot to enter.
// Only fixed dates that are safe to assume. You can still enter a result on them, and it then shows as usual.
// `short` is for tight spaces, such as the boxes on the share card.
type Holiday = { name: string; short: string; icon: string };

const HOLIDAYS: Record<string, Holiday> = {
  "12-25": { name: "Christmas Day", short: "XMAS", icon: "🎄" },
  "01-01": { name: "New Year's Day", short: "NEW YEAR", icon: "🎉" },
};

// `key` is a date like "2026-12-25". Returns undefined for an ordinary day.
export const holidayOn = (key: string): Holiday | undefined => HOLIDAYS[key.slice(5)];
