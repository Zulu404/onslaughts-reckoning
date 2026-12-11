import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import HubShell from "@/components/hub/HubShell";
import PanelSkeleton from "@/components/PanelSkeleton";
import RaidBody, { type RaidSearch } from "./RaidBody";

export const metadata: Metadata = {
  title: "Raid — Onslaught's Reckoning",
  robots: { index: false },
};

export default function RaidPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RaidSearch>;
}) {
  return (
    <HubShell>
      <main className="mx-auto max-w-5xl px-5 py-8">
        <Link
          href="/raids"
          className="text-sm text-stone-500 transition-colors hover:text-stone-200"
        >
          ← All raids
        </Link>

        {/* The id is per-URL data, so it is read inside the boundary and the
            static shell above is shared by every raid. */}
        <Suspense fallback={<div className="mt-4"><PanelSkeleton rows={6} /></div>}>
          <RaidBody params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </HubShell>
  );
}
