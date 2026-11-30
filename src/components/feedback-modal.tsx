"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Send,
  Sparkles,
  Star,
  Wand2,
} from "lucide-react";
import { LiquidGlassModalShell } from "@/components/liquid-glass-modal-shell";
import { useLanguage } from "@/components/language-provider";
import { submitFeedback } from "@/app/actions/feedback";

type FeedbackCategory = "GENERAL" | "BUG" | "FEATURE" | "UX";

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string | null;
}

const CATEGORIES: {
  id: FeedbackCategory;
  labelEn: string;
  labelNe: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "GENERAL",
    labelEn: "General",
    labelNe: "सामान्य",
    icon: MessageSquareHeart,
  },
  {
    id: "FEATURE",
    labelEn: "Feature Idea",
    labelNe: "नयाँ सुविधा",
    icon: Lightbulb,
  },
  {
    id: "UX",
    labelEn: "Design & UX",
    labelNe: "डिजाइन / अनुभव",
    icon: Wand2,
  },
  {
    id: "BUG",
    labelEn: "Bug Report",
    labelNe: "बग रिपोर्ट",
    icon: Bug,
  },
];

const GLASS_SURFACE =
  "bg-white/55 dark:bg-slate-800/50 backdrop-blur-xl border border-white/80 dark:border-white/12 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]";

export default function FeedbackModal({
  isOpen,
  onClose,
  userEmail,
}: FeedbackModalProps) {
  const { tx } = useLanguage();
  const [category, setCategory] = useState<FeedbackCategory>("GENERAL");
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const resetForm = () => {
    setCategory("GENERAL");
    setRating(5);
    setHoverRating(null);
    setMessage("");
    setEmail("");
    setError(null);
    setSubmitted(false);
  };

  const handleClose = () => {
    onClose();
    setTimeout(resetForm, 220);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (message.trim().length < 5) {
      setError(
        tx(
          "Please write at least 5 characters so we can understand your feedback.",
          "कृपया कम्तीमा ५ अक्षरको सुझाव लेख्नुहोस्।"
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const pageUrl =
        typeof window !== "undefined" ? window.location.pathname : undefined;
      const result = await submitFeedback({
        category,
        rating,
        message: message.trim(),
        email: userEmail ? undefined : email.trim(),
        pageUrl,
      });

      if (!result.success) {
        setError(
          result.error ||
            tx(
              "Could not send feedback. Please try again.",
              "सुझाव पठाउन सकिएन। कृपया फेरि प्रयास गर्नुहोस्।"
            )
        );
        return;
      }

      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const activeStar = hoverRating ?? rating;

  return (
    <AnimatePresence>
      {isOpen && (
        <LiquidGlassModalShell
          titleId="liquid-feedback-modal-title"
          badgeText={tx("KamGhar Feedback", "कामघर सुझाव")}
          title={tx("Share Your Feedback", "आफ्नो सुझाव साझा गर्नुहोस्")}
          subtitle={tx(
            "Help us improve KamGhar with your ideas, bug reports, or experience.",
            "तपाईंको सुझाव, समस्या वा अनुभव साझा गरेर कामघरलाई अझ राम्रो बनाउन मद्दत गर्नुहोस्।"
          )}
          onClose={handleClose}
        >
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`rounded-3xl p-6 sm:p-8 text-center space-y-4 ${GLASS_SURFACE}`}
            >
              <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400/25 to-teal-500/25 border border-emerald-400/50 dark:border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-300 shadow-lg shadow-emerald-500/15">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {tx("Thank you for your feedback!", "तपाईंको सुझावको लागि धन्यवाद!")}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                  {tx(
                    "We received your message and will use it to make KamGhar better for everyone in Nepal.",
                    "तपाईंको सन्देश प्राप्त भयो। यसले कामघरलाई सबैका लागि अझ उपयोगी बनाउन मद्दत गर्नेछ।"
                  )}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 border border-white/85 dark:border-white/15 transition cursor-pointer"
                >
                  {tx("Send Another", "अर्को पठाउनुहोस्")}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:brightness-105 shadow-lg shadow-orange-500/25 transition cursor-pointer"
                >
                  {tx("Done", "सम्पन्न")}
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Category Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {tx("Feedback Type", "सुझावको प्रकार")}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORIES.map((item) => {
                    const Icon = item.icon;
                    const active = category === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCategory(item.id)}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? "bg-gradient-to-br from-orange-500/90 to-amber-500/90 text-white border border-white/50 shadow-lg shadow-orange-500/25 scale-[1.02]"
                            : `${GLASS_SURFACE} text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800/75`
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {tx(item.labelEn, item.labelNe)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Experience Rating */}
              <div className={`rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 ${GLASS_SURFACE}`}>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {tx("Overall Experience", "समग्र अनुभव")}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {tx(
                      "Rate how KamGhar feels so far",
                      "कामघर प्रयोग गर्दाको अनुभव मूल्याङ्कन गर्नुहोस्"
                    )}
                  </p>
                </div>

                <div
                  className="flex items-center gap-1"
                  onMouseLeave={() => setHoverRating(null)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = star <= activeStar;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} out of 5`}
                        className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 transition-colors ${
                            filled
                              ? "fill-amber-400 text-amber-500 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]"
                              : "text-slate-300 dark:text-slate-600"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="feedback-message"
                    className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {tx("Your Message", "तपाईंको सन्देश")}
                  </label>
                  <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                    {message.length}/2000
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={tx(
                    "Tell us what you love, what feels confusing, or what feature would help you most...",
                    "तपाईंलाई के मन पर्यो, के सुधार्न सकिन्छ, वा कस्तो सुविधा चाहनुहुन्छ लेख्नुहोस्..."
                  )}
                  className={`w-full rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500/60 resize-none transition ${GLASS_SURFACE}`}
                />
              </div>

              {/* Guest Email (if not signed in) */}
              {!userEmail && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="feedback-email"
                    className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {tx("Email (Optional)", "इमेल (ऐच्छिक)")}
                  </label>
                  <input
                    id="feedback-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`w-full rounded-2xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500/60 transition ${GLASS_SURFACE}`}
                  />
                </div>
              )}

              {error && (
                <div className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-500/12 border border-red-400/40 dark:border-red-500/30 backdrop-blur-md">
                  {error}
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-1 flex items-center justify-between gap-3">
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                  <span>
                    {userEmail
                      ? tx(`Sending as ${userEmail}`, `${userEmail} को रूपमा पठाइँदै`)
                      : tx("Direct to KamGhar team", "सिधै कामघर टिममा पठाइन्छ")}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/70 border border-transparent hover:border-white/75 dark:hover:border-white/10 transition cursor-pointer"
                  >
                    {tx("Cancel", "रद्द गर्नुहोस्")}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 hover:brightness-105 disabled:opacity-60 shadow-lg shadow-orange-500/25 transition cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{tx("Sending...", "पठाइँदै...")}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>{tx("Submit Feedback", "सुझाव पठाउनुहोस्")}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </LiquidGlassModalShell>
      )}
    </AnimatePresence>
  );
}
