import { Suspense } from "react";
import { getPublicWorkers } from "@/app/actions/profile";
import { getLayoutUser } from "@/lib/auth-server";
import WorkersFeed from "./workers-feed";
import JobsLayout from "@/app/jobs/jobs-layout";
import LoadingAnimation from "@/components/loading-animation";

export const metadata = {
  title: "Find Skilled Workers & Technicians in Nepal - KamGhar",
  description: "Browse verified local electricians, plumbers, carpenters, cleaners, and freelance talent across Nepal.",
};

export default async function WorkersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; district?: string; skill?: string }>;
}) {
  const params = await searchParams;
  const initialSearch = params?.search?.trim() || "";
  const initialDistrict = params?.district?.trim() || "";
  const initialSkill = params?.skill?.trim() || "";

  const [layoutUser, initialWorkers] = await Promise.all([
    getLayoutUser(),
    getPublicWorkers({
      ...(initialSearch ? { search: initialSearch } : {}),
      ...(initialDistrict && initialDistrict !== "ALL" ? { district: initialDistrict } : {}),
      ...(initialSkill && initialSkill !== "ALL" ? { skill: initialSkill } : {}),
    }),
  ]);

  return (
    <JobsLayout user={layoutUser} breadcrumb="Worker Directory">
      <div className="px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <Suspense
          fallback={
            <div className="h-96 flex items-center justify-center">
              <LoadingAnimation compact />
            </div>
          }
        >
          <WorkersFeed
            initialWorkers={initialWorkers as any}
            initialSearch={initialSearch}
            currentUserRole={layoutUser?.role ?? null}
          />
        </Suspense>
      </div>
    </JobsLayout>
  );
}
