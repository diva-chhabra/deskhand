"use client";

/** A pill-shaped toggle button. */
export function Chip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium ${selected ? "border-ink bg-ink text-white" : "border-[#dcdcd6] bg-white hover:border-ink"}`}
    >
      {label}
    </button>
  );
}
