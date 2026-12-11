import Link from "next/link";

export function NavLinkView({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-orange-950/40 text-amber-100 shadow-[inset_2px_0_0_0_#dc3005]"
          : "text-stone-400 hover:bg-stone-900/60 hover:text-stone-100"
      }`}
    >
      {label}
    </Link>
  );
}
