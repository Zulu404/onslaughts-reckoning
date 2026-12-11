import { Suspense } from "react";
import type { Metadata } from "next";
import HubShell, { PageTitle } from "@/components/hub/HubShell";
import PanelSkeleton from "@/components/PanelSkeleton";
import RaidsBody from "./RaidsBody";

export const metadata: Metadata = {
  title: "Raids — Onslaught's Reckoning",
  robots: { index: false },
};

export default function RaidsPage({
  searchParams,
}: {
  searchParams: Promise<{ invalid?: string }>;
}) {
  return (
    <HubShell>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <PageTitle subtitle="Sign up for raid nights and see your group">
          Raids
        </PageTitle>

        <Suspense fallback={<PanelSkeleton rows={4} />}>
          <RaidsBody searchParams={searchParams} />
        </Suspense>
      </main>
    </HubShell>
  );
}
