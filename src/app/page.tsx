import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getFastAuthUserId } from "@/lib/auth-server";
import HomeView from "@/components/home-view";
import { getActiveAds } from "@/app/actions/ads";

export const dynamic = "force-dynamic";

export default async function Home() {
  const userId = await getFastAuthUserId();

  if (userId) {
    redirect("/dashboard");
  }

  const landingAds = await getActiveAds("LANDING", "ALL");

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="h-10 w-10 border-4 border-orange-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <HomeView ads={landingAds} />
    </Suspense>
  );
}
