import { Suspense } from "react";
import type { Metadata } from "next";
import HubShell, { PageTitle } from "@/components/hub/HubShell";
import PanelSkeleton from "@/components/PanelSkeleton";
import AdminTabs from "../AdminTabs";
import RecruitmentAdminBody from "./RecruitmentAdminBody";

export const metadata: Metadata = {
  title: "Recruitment — Admin — Onslaught's Reckoning",
  robots: { index: false },
};

export default function RecruitmentAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; invalid?: string }>;
}) {
  return (
    <HubShell>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <PageTitle subtitle="The classes and roles listed on the home page">
          Admin
        </PageTitle>
        <AdminTabs />

        <Suspense fallback={<PanelSkeleton rows={4} />}>
          <RecruitmentAdminBody searchParams={searchParams} />
        </Suspense>
      </main>
    </HubShell>
  );
}
