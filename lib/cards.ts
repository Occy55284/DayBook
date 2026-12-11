// The cards a customer can choose to hide, for each page.
// Each card has a short "id" (this is what gets saved on the account) and a label (what the customer reads).
// The main card on each page (Net P&L on Insights, Best trading day on Statistics) is NOT in these lists on purpose:
// it always shows, so a page can never end up empty.
export const HIDEABLE_CARDS = [
  { id: "target", label: "Monthly target" },
  { id: "share", label: "Share your results" },
  { id: "capital", label: "Capital" },
  { id: "lot", label: "Lot size" },
  { id: "best-day", label: "Best day" },
  { id: "worst-day", label: "Worst day" },
  { id: "average-day", label: "Average day" },
  { id: "streak", label: "Streak" },
  { id: "daily-chart", label: "Profit & loss chart" },
  { id: "running-total", label: "Running total" },
] as const;

// Statistics page. Ids start with "stats-" so they can never clash with the Insights ones.
export const STATS_CARDS = [
  { id: "stats-weekday-chart", label: "Average profit by weekday" },
  { id: "stats-weekday-table", label: "Weekday breakdown" },
  { id: "stats-best-week", label: "Best week" },
  { id: "stats-worst-week", label: "Worst week" },
  { id: "stats-copy-report", label: "Copy report" },
] as const;

export type CardId = (typeof HIDEABLE_CARDS)[number]["id"] | (typeof STATS_CARDS)[number]["id"];

const KNOWN = new Set<string>([...HIDEABLE_CARDS, ...STATS_CARDS].map((c) => c.id));

// Cleans up whatever came back from the database: keeps only ids we know, drops repeats.
// (So an old or odd saved value can never break the page.)
export function cleanHidden(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === "string" && KNOWN.has(v)))];
}

export const isHidden = (hidden: string[], id: CardId): boolean => hidden.includes(id);

// Returns a new list with this card hidden (if it was showing) or shown again (if it was hidden).
export function toggleHidden(hidden: string[], id: CardId): string[] {
  return hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id];
}
