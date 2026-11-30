"use client";

import { useState } from "react";
import {
  Bug,
  Lightbulb,
  Mail,
  MessageSquareHeart,
  Star,
  User,
  Wand2,
} from "lucide-react";
import type { AdminFeedbackItem } from "@/app/actions/feedback";

const CATEGORY_META: Record<
  AdminFeedbackItem["category"],
  {
    label: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  GENERAL: {
    label: "General",
    badgeClass:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    icon: MessageSquareHeart,
  },
  FEATURE: {
    label: "Feature Idea",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
    icon: Lightbulb,
  },
  UX: {
    label: "Design & UX",
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
    icon: Wand2,
  },
  BUG: {
    label: "Bug Report",
    badgeClass:
      "bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300",
    icon: Bug,
  },
};

export default function AdminFeedbackPanel({
  feedbacks,
}: {
  feedbacks: AdminFeedbackItem[];
}) {
  const [filter, setFilter] = useState<"ALL" | AdminFeedbackItem["category"]>("ALL");

  const filtered =
    filter === "ALL"
      ? feedbacks
      : feedbacks.filter((item) => item.category === filter);

  const rated = feedbacks.filter((f) => typeof f.rating === "number");
  const avgRating =
    rated.length > 0
      ? (rated.reduce((acc, f) => acc + (f.rating ?? 0), 0) / rated.length).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            <span>User Feedback</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            All feedback submitted from the sidebar modal across KamGhar.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
            Total: {feedbacks.length}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            <span>Avg: {avgRating}</span>
          </span>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "GENERAL", "FEATURE", "UX", "BUG"] as const).map((cat) => {
          const active = filter === cat;
          const count =
            cat === "ALL"
              ? feedbacks.length
              : feedbacks.filter((f) => f.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                active
                  ? "bg-orange-600 text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {cat === "ALL" ? "All" : CATEGORY_META[cat].label} ({count})
            </button>
          );
        })}
      </div>

      {/* Feedback List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          No feedback entries found for this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const meta = CATEGORY_META[item.category];
            const Icon = meta.icon;
            const senderName =
              item.user?.workerProfile?.name ||
              item.user?.recruiterProfile?.name ||
              item.email ||
              "Anonymous Guest";
            const senderEmail = item.user?.email || item.email;

            return (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{meta.label}</span>
                    </span>

                    {typeof item.rating === "number" && (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= item.rating!
                                ? "fill-amber-400 text-amber-500"
                                : "text-slate-200 dark:text-slate-700"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {item.message}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                      {senderName}
                    </span>
                    {senderEmail && senderEmail !== senderName && (
                      <span className="inline-flex items-center gap-1 truncate text-slate-400">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{senderEmail}</span>
                      </span>
                    )}
                    {item.pageUrl && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                        {item.pageUrl}
                      </span>
                    )}
                  </div>

                  <span className="shrink-0 font-mono text-[10px]">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
