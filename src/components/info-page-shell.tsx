"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppHeader from "@/components/app-header";
import { useLanguage } from "@/components/language-provider";

export type InfoSection = {
  headingEn: string;
  headingNe: string;
  bodyEn: string;
  bodyNe: string;
};

export default function InfoPageShell({
  badgeEn,
  badgeNe,
  titleEn,
  titleNe,
  subtitleEn,
  subtitleNe,
  sections,
}: {
  badgeEn: string;
  badgeNe: string;
  titleEn: string;
  titleNe: string;
  subtitleEn: string;
  subtitleNe: string;
  sections: InfoSection[];
}) {
  const { tx } = useLanguage();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pb-20 sm:pb-12">
      <AppHeader badgeText={badgeEn} badgeTextNe={badgeNe} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tx("Back to Home", "गृहपृष्ठमा फर्कनुहोस्")}</span>
        </Link>

        <div className="mb-8">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 mb-2">
            {tx(badgeEn, badgeNe)}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {tx(titleEn, titleNe)}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {tx(subtitleEn, subtitleNe)}
          </p>
        </div>

        <div className="space-y-4">
          {sections.map((section) => (
            <section
              key={section.headingEn}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs"
            >
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-2">
                {tx(section.headingEn, section.headingNe)}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {tx(section.bodyEn, section.bodyNe)}
              </p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
