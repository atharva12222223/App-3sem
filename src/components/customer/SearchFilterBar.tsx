"use client";

// Search + category filter chips. Chips are icon-led for quick scanning.
import { CATEGORIES, CategoryId } from "@/lib/categories";

export function SearchFilterBar({
  query,
  onQueryChange,
  category,
  onCategoryChange,
  dutyOnly,
  onDutyOnlyChange,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  category: CategoryId | "ALL";
  onCategoryChange: (c: CategoryId | "ALL") => void;
  dutyOnly: boolean;
  onDutyOnlyChange: (v: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl" aria-hidden>
          🔍
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder='Search "chaat", "flowers", "sabzi"…'
          aria-label="Search vendors"
          className="w-full rounded-2xl border-2 border-slate-200 bg-white py-3.5 pl-12 pr-12 text-base font-semibold shadow-sm focus:border-civic-600 focus:outline-none focus:ring-4 focus:ring-civic-600/10"
        />
        {query && (
          <button type="button" onClick={() => onQueryChange("")} aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-sm font-extrabold text-slate-600 transition hover:bg-slate-200">
            ✕
          </button>
        )}
      </div>

      <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Filter by category">
        <FilterChip
          active={category === "ALL"}
          onClick={() => onCategoryChange("ALL")}
          icon="✨"
          label="All"
        />
        {CATEGORIES.map((c) => (
          <FilterChip
            key={c.id}
            active={category === c.id}
            onClick={() => onCategoryChange(c.id)}
            icon={c.icon}
            label={c.en}
            labelHi={c.hi}
          />
        ))}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={dutyOnly}
        onClick={() => onDutyOnlyChange(!dutyOnly)}
        className={`inline-flex min-h-[48px] items-center gap-2.5 rounded-full border-2 py-2 pl-3 pr-4 text-sm font-extrabold transition active:scale-[0.98] ${
          dutyOnly ? "border-verified-500 bg-verified-50 text-verified-700" : "border-slate-200 bg-white text-slate-600"
        }`}
      >
        <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition ${dutyOnly ? "bg-verified-500" : "bg-slate-300"}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${dutyOnly ? "left-[22px]" : "left-0.5"}`} />
        </span>
        🟢 Open now only <span className="font-semibold opacity-75">/ केवल खुले विक्रेता</span>
      </button>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  icon,
  label,
  labelHi,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
  labelHi?: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full border-2 px-4 py-2.5 text-sm font-bold whitespace-nowrap transition active:scale-95 ${
        active
          ? "border-civic-600 bg-civic-600 text-white shadow"
          : "border-slate-200 bg-white text-slate-700 hover:border-civic-600"
      }`}
    >
      <span aria-hidden>{icon}</span>
      {label}
      {labelHi && <span className={`text-xs ${active ? "opacity-80" : "text-slate-400"}`}>{labelHi}</span>}
    </button>
  );
}
