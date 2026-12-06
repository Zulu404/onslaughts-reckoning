import type { Priority } from "@/lib/recruitment";

const TONE: Record<Priority, string> = {
  High: "border-orange-500/60 bg-orange-600/20 text-orange-200",
  Medium: "border-amber-700/50 bg-amber-900/20 text-amber-200/90",
  Low: "border-stone-700 bg-stone-800/40 text-stone-400",
};

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${TONE[priority] ?? TONE.Low}`}
    >
      {priority} priority
    </span>
  );
}
