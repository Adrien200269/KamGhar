"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, X, Loader2, CheckCircle2, MessageSquareQuote } from "lucide-react";
import { submitReview } from "@/app/actions/review";
import { useLanguage } from "@/components/language-provider";

interface RateWorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  jobTitle: string;
  workerId: string;
  workerName: string;
  workerPhoto?: string | null;
  existingReview?: {
    id: string;
    rating: number;
    comment: string | null;
  } | null;
  onSuccess?: (review: {
    id: string;
    jobId: string;
    targetUserId: string;
    rating: number;
    comment: string | null;
  }) => void;
}

const RATING_LABELS: Record<number, { en: string; ne: string }> = {
  1: { en: "Poor", ne: "कमजोर" },
  2: { en: "Fair", ne: "ठीकै" },
  3: { en: "Good", ne: "राम्रो" },
  4: { en: "Very Good", ne: "धेरै राम्रो" },
  5: { en: "Excellent", ne: "उत्कृष्ट" },
};

export default function RateWorkerModal({
  isOpen,
  onClose,
  jobId,
  jobTitle,
  workerId,
  workerName,
  workerPhoto,
  existingReview,
  onSuccess,
}: RateWorkerModalProps) {
  const { tx } = useLanguage();
  const modalKey = `${jobId}:${workerId}:${existingReview?.id ?? ""}:${existingReview?.rating ?? ""}`;
  const [prevModalKey, setPrevModalKey] = useState(modalKey);
  const [rating, setRating] = useState<number>(existingReview?.rating ?? 5);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [comment, setComment] = useState<string>(existingReview?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (prevModalKey !== modalKey) {
    setPrevModalKey(modalKey);
    setRating(existingReview?.rating ?? 5);
    setComment(existingReview?.comment ?? "");
    setError(null);
  }

  if (!isOpen) return null;

  const activeStars = hoveredRating || rating;
  const label = RATING_LABELS[activeStars];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || rating < 1 || rating > 5) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await submitReview({
        jobId,
        targetUserId: workerId,
        rating,
        comment: comment.trim() || null,
      });

      if (!res.success || !res.review) {
        setError(res.error || tx("Failed to submit rating.", "मूल्याङ्कन पठाउन असफल भयो।"));
        return;
      }

      onSuccess?.(res.review);
      onClose();
    } catch {
      setError(tx("An unexpected error occurred.", "अप्रत्याशित त्रुटि भयो।"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-amber-50/60 dark:bg-amber-950/20">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <Star className="w-4 h-4 fill-current" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {existingReview
                    ? tx("Update Worker Rating", "मूल्याङ्कन अद्यावधिक गर्नुहोस्")
                    : tx("Rate Completed Work", "कामको मूल्याङ्कन गर्नुहोस्")}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                  {jobTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            {/* Worker Summary */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              {workerPhoto ? (
                <img
                  src={workerPhoto}
                  alt={workerName}
                  className="w-11 h-11 rounded-2xl object-cover border border-amber-200 dark:border-amber-800/50"
                />
              ) : (
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-extrabold text-base flex items-center justify-center">
                  {workerName[0]?.toUpperCase() || "W"}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {workerName}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{tx("Work Completed", "काम सम्पन्न")}</span>
                </p>
              </div>
            </div>

            {/* Interactive Star Selector */}
            <div className="text-center space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {tx("How was your experience with this worker?", "कामदारको काम कस्तो लाग्यो?")}
              </p>
              <div className="flex items-center justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= activeStars;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoveredRating(star)}
                      onMouseLeave={() => setHoveredRating(0)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="p-1.5 rounded-xl hover:scale-110 transition-transform cursor-pointer focus:outline-none"
                    >
                      <Star
                        className={`w-8 h-8 transition-colors ${
                          filled
                            ? "text-amber-400 fill-amber-400 drop-shadow-xs"
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              {label && (
                <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                  {activeStars}/5 • {tx(label.en, label.ne)}
                </p>
              )}
            </div>

            {/* Optional Written Review */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <MessageSquareQuote className="w-3.5 h-3.5 text-orange-500" />
                <span>{tx("Write a short review (optional)", "छोटो समीक्षा लेख्नुहोस् (ऐच्छिक)")}</span>
              </label>
              <textarea
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={tx(
                  "Share punctuality, work quality, and professionalism...",
                  "कामको गुणस्तर, समयपालन र व्यवहारबारे लेख्नुहोस्..."
                )}
                className="w-full px-3.5 py-2.5 text-xs rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 resize-none"
              />
            </div>

            {error && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3 py-2 rounded-xl">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                {tx("Later", "पछि")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white shadow-sm transition cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Star className="w-3.5 h-3.5 fill-current" />
                )}
                <span>
                  {existingReview
                    ? tx("Save Rating", "मूल्याङ्कन सेभ गर्नुहोस्")
                    : tx("Submit Rating", "मूल्याङ्कन पठाउनुहोस्")}
                </span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
