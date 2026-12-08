import type { Priority } from "@/lib/recruitment";

const TONE: Record<Priority, string> = {
  High: "border-orange-500/60 bg-orange-600/20 text-orange-200",
  Medium: "border-amber-700/50 bg-amber-900/20 text-amber-200/90",
  Low: "border-stone-700 bg-stone-800/40 text-stone-400",
};

const SIZE = {
  md: "px-2 py-0.5 text-[10px] tracking-wider",
  sm: "px-1.5 py-px text-[8px] leading-tight tracking-wide",
};

export default function PriorityBadge({
  priority,
  size = "md",
}: {
  priority: Priority;
  size?: keyof typeof SIZE;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border uppercase ${SIZE[size]} ${TONE[priority] ?? TONE.Low}`}
    >
      {priority} priority
    </span>
  );
}
