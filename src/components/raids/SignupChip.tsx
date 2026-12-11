import { STATUS_LABEL, type SignupStatus } from "@/lib/raids";

const TONE: Record<SignupStatus, string> = {
  Signed: "border-emerald-700/60 bg-emerald-950/40 text-emerald-200",
  Tentative: "border-amber-700/60 bg-amber-950/30 text-amber-200",
  Absent: "border-stone-700 bg-stone-900/60 text-stone-400",
};

/** The player's own answer to a raid, in the wording they chose it with. */
export default function SignupChip({ status }: { status: SignupStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${TONE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
