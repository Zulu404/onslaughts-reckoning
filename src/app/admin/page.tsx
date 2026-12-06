import { Suspense } from "react";
import type { Metadata } from "next";
import HubShell, { PageTitle } from "@/components/hub/HubShell";
import PanelSkeleton from "@/components/PanelSkeleton";
import AdminBody from "./AdminBody";
import AdminTabs from "./AdminTabs";

export const metadata: Metadata = {
  title: "Admin — Onslaught's Reckoning",
  robots: { index: false },
};

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string; invalid?: string }>;
}) {
  return (
    <HubShell>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <PageTitle subtitle="Players, characters and admin rights">
          Admin
        </PageTitle>
        <AdminTabs />

        <Suspense fallback={<PanelSkeleton rows={5} />}>
          <AdminBody searchParams={searchParams} />
        </Suspense>
      </main>
    </HubShell>
  );
}
