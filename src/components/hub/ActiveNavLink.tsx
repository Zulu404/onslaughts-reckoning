"use client";

import { usePathname } from "next/navigation";
import { NavLinkView } from "./NavLinkView";

/** Client-side only so the active item can be derived from the URL. */
export default function ActiveNavLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return <NavLinkView href={href} label={label} active={active} />;
}
