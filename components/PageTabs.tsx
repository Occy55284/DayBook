"use client";

// Two buttons at the top of a long page, so only half of it shows at a time.
export default function PageTabs<T extends string>({ label, tabs, value, onChange }: {
  label: string;
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="view-switch page-tabs" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" className={value === t.id ? "on" : ""} aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
