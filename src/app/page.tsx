import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import HomeView, { type LandingStats } from "@/components/home-view";
import { getActiveAds } from "@/app/actions/ads";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  const defaultStats: LandingStats = {
    workersCount: 0,
    verifiedWorkersCount: 0,
    openJobsCount: 0,
    completedJobsCount: 0,
  };

  const [landingAds, stats] = await Promise.all([
    getActiveAds("LANDING", "ALL"),
    (async (): Promise<LandingStats> => {
      try {
        const [workersCount, verifiedWorkersCount, openJobsCount, completedJobsCount] =
          await Promise.all([
            prisma.workerProfile.count({ where: { user: { role: "WORKER" } } }),
            prisma.workerProfile.count({
              where: { kycStatus: "VERIFIED", user: { role: "WORKER" } },
            }),
            prisma.job.count({ where: { status: "OPEN" } }),
            prisma.job.count({ where: { status: "COMPLETED" } }),
          ]);
        return { workersCount, verifiedWorkersCount, openJobsCount, completedJobsCount };
      } catch {
        return defaultStats;
      }
    })(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="h-10 w-10 border-4 border-orange-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <HomeView ads={landingAds} stats={stats} />
    </Suspense>
  );
}
