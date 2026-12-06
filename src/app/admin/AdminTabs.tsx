"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Players" },
  { href: "/admin/recruitment", label: "Recruitment" },
];

export default function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 border-b border-stone-800">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm transition-colors ${
              active
                ? "border-orange-600 text-amber-100"
                : "border-transparent text-stone-500 hover:text-stone-200"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
