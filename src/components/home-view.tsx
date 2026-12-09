"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Briefcase,
  Users,
  ShieldCheck,
  Zap,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Wrench,
  Paintbrush,
  BookOpen,
  Laptop,
  Truck,
  Star,
  Check,
  X,
  Search,
  Calculator,
  HelpCircle,
  Lock,
  FileText,
  Mail,
  Clock,
} from "lucide-react";
import ChatModal from "@/components/chat-modal";
import AppHeader from "@/components/app-header";
import HomeNotebook from "@/components/home-notebook";
import SponsoredAdsSection from "@/components/sponsored-ads-section";
import type { PublicAdItem } from "@/app/actions/ads";
import { useLanguage } from "@/components/language-provider";
import { NEPAL_DISTRICTS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

export type LandingStats = {
  workersCount: number;
  verifiedWorkersCount: number;
  openJobsCount: number;
  completedJobsCount: number;
};

const HERO_SLIDES = [
  {
    src: "/worker-electrician.jpg",
    alt: "Electrician at work",
    label: "Electrician",
    labelNe: "इलेक्ट्रीसियन",
    sublabel: "1.2 km away",
    sublabelNe: "१.२ किमी टाढा",
    icon: Zap,
    iconBg: "bg-orange-100 dark:bg-orange-950",
    iconColor: "text-orange-600 dark:text-orange-400",
    available: true,
  },
  {
    src: "/worker-digital.webp",
    alt: "Digital freelancer",
    label: "Digital Freelancer",
    labelNe: "डिजिटल फ्रिल्यान्सर",
    sublabel: "0.8 km away",
    sublabelNe: "०.८ किमी टाढा",
    icon: Laptop,
    iconBg: "bg-blue-100 dark:bg-blue-950",
    iconColor: "text-blue-600 dark:text-blue-400",
    available: true,
  },
  {
    src: "/worker-plumber.jpg",
    alt: "Plumber at work",
    label: "Plumber",
    labelNe: "प्लम्बर",
    sublabel: "2.3 km away",
    sublabelNe: "२.३ किमी टाढा",
    icon: Wrench,
    iconBg: "bg-amber-100 dark:bg-amber-950",
    iconColor: "text-amber-600 dark:text-amber-400",
    available: false,
  },
  {
    src: "/worker-cleaner.webp",
    alt: "Home cleaner",
    label: "Home Cleaner",
    labelNe: "घर सरसफाइ",
    sublabel: "1.7 km away",
    sublabelNe: "१.७ किमी टाढा",
    icon: Sparkles,
    iconBg: "bg-emerald-100 dark:bg-emerald-950",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    available: true,
  },
];

const SAMPLE_NEARBY_MATCHES = [
  {
    initials: "ST",
    name: "Suraj Tamang",
    trade: "Electrician & Wiring",
    tradeNe: "इलेक्ट्रीसियन र वायरिङ",
    distance: "0.8 km",
    rating: "4.9",
    rate: "NPR 900/hr",
    badge: "KYC",
    avatarBg: "bg-orange-500",
  },
  {
    initials: "BR",
    name: "Bikash Rai",
    trade: "Plumbing & Pipe Leak",
    tradeNe: "प्लम्बिङ र पाइप मर्मत",
    distance: "1.4 km",
    rating: "4.8",
    rate: "NPR 750/hr",
    badge: "KYC",
    avatarBg: "bg-sky-600",
  },
  {
    initials: "RM",
    name: "Ramesh Magar",
    trade: "Kitchen Sink & Tap Fix",
    tradeNe: "सिंक र धारा मर्मत",
    distance: "2.1 km",
    rating: "4.7",
    rate: "NPR 650/hr",
    badge: "Nearest",
    avatarBg: "bg-emerald-600",
  },
];

const CATEGORIES = [
  {
    name: "Electrician",
    nameNe: "इलेक्ट्रीसियन",
    workerSkill: "Electrician",
    jobCategory: "Electrician",
    desc: "Wiring, MCB, inverter & short-circuit",
    descNe: "वायारिङ, MCB र इन्भर्टर",
    icon: Zap,
    accent: "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60",
  },
  {
    name: "Plumbing",
    nameNe: "प्लम्बिङ",
    workerSkill: "Plumbing",
    jobCategory: "Plumbing",
    desc: "Pipe leaks, water tank & bathroom fit",
    descNe: "पाइप चुहावट र ट्याङ्की मर्मत",
    icon: Wrench,
    accent: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60",
  },
  {
    name: "Painting & Masonry",
    nameNe: "पेन्टिङ र डकर्मी",
    workerSkill: "Painting",
    jobCategory: "Painting & Masonry",
    desc: "Interior walls, waterproofing & plaster",
    descNe: "रङरोगन, प्लास्टर र मर्मत",
    icon: Paintbrush,
    accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60",
  },
  {
    name: "Carpentry",
    nameNe: "सिकर्मी / काष्ठकला",
    workerSkill: "Carpentry",
    jobCategory: "Carpentry",
    desc: "Doors, furniture repair & shelving",
    descNe: "ढोका, झ्याल र फर्निचर मर्मत",
    icon: Briefcase,
    accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60",
  },
  {
    name: "Tutoring & Classes",
    nameNe: "ट्युसन र कक्षाहरू",
    workerSkill: "Tutoring",
    jobCategory: "Tutoring & Classes",
    desc: "Home tuition, SEE prep, music & English",
    descNe: "होम ट्युसन, गणित र अंग्रेजी",
    icon: BookOpen,
    accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60",
  },
  {
    name: "Digital & Design",
    nameNe: "डिजिटल र डिजाइन",
    workerSkill: "Graphic Design",
    jobCategory: "Digital & Design",
    desc: "Flyers, web dev, video & social media",
    descNe: "फ्लायर, वेबसाइट र भिडियो एडिटिङ",
    icon: Laptop,
    accent: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60",
  },
  {
    name: "Delivery & Moving",
    nameNe: "डेलिभरी र ढुवानी",
    workerSkill: "Motorcycle Delivery",
    jobCategory: "Delivery & Moving",
    desc: "Same-day parcel, shifting & errands",
    descNe: "तुरुन्त डेलिभरी र सामान ढुवानी",
    icon: Truck,
    accent: "text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60",
  },
  {
    name: "Home Cleaning",
    nameNe: "घर सरसफाइ",
    workerSkill: "Home Cleaning",
    jobCategory: "Home Cleaning",
    desc: "Deep kitchen, bathroom & festive clean",
    descNe: "भान्सा, बाथरुम र पूर्ण सरसफाइ",
    icon: Sparkles,
    accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
  },
];

const QUICK_SEARCH_CHIPS = [
  { label: "Electrician", labelNe: "इलेक्ट्रीसियन", query: "Electrician" },
  { label: "Plumbing", labelNe: "प्लम्बिङ", query: "Plumbing" },
  { label: "Home Cleaning", labelNe: "सरसफाइ", query: "Home Cleaning" },
  { label: "Tutoring", labelNe: "ट्युसन", query: "Tutoring" },
  { label: "Graphic Design", labelNe: "डिजाइन", query: "Graphic Design" },
];

function HeroShowcase({ stats }: { stats: LandingStats }) {
  const { tx } = useLanguage();
  const [viewMode, setViewMode] = useState<"MATCH_UI" | "PHOTOS">("MATCH_UI");
  const [current, setCurrent] = useState(0);
  const total = HERO_SLIDES.length;

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % total);
    }, 3500);
    return () => clearInterval(interval);
  }, [total]);

  const slide = HERO_SLIDES[current];
  const Icon = slide.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.25 }}
      className="relative mt-2 lg:mt-0"
    >
      {/* Mode Switcher Pill */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("MATCH_UI")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
              viewMode === "MATCH_UI"
                ? "bg-[#f85f0a] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {tx("Live Match Preview", "प्रत्यक्ष म्याच प्रिभ्यू")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("PHOTOS")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
              viewMode === "PHOTOS"
                ? "bg-[#f85f0a] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {tx("Local Pros", "स्थानीय कामदार")}
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-1 rounded-full">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {tx("0% Worker Cut", "०% कमिसन")}
        </span>
      </div>

      {viewMode === "MATCH_UI" ? (
        /* ── Interactive Product UI Preview Card (HomeSewa-inspired clarity + KamGhar GPS model) ── */
        <div className="relative rounded-3xl bg-slate-900 dark:bg-slate-900 text-white border border-slate-800 shadow-[0px_20px_50px_0px_rgba(15,23,42,0.22)] p-5 sm:p-6 overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-orange-500/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

          {/* Card Top Header */}
          <div className="relative flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                <Image src="/logo.png" alt="KamGhar" width={28} height={28} className="w-full h-full object-contain" />
              </div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">
                  Kam<span className="text-[#f85f0a]">Ghar</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {tx("काम घर · Kathmandu Proximity Match", "काम घर · काठमाडौं नजिकको म्याचिङ")}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-300 bg-orange-500/15 border border-orange-500/30 px-2.5 py-1 rounded-full">
              <MapPin className="w-3 h-3 text-[#f85f0a]" />
              {tx("3 km radius", "३ किमी दायरा")}
            </span>
          </div>

          {/* Sample Posted Gig Box */}
          <div className="relative mt-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  <span>{tx("Kitchen sink pipe leaking", "भान्साको सिंक पाइप चुहावट")}</span>
                  <span aria-hidden="true">🔧</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-rose-400" />
                    {tx("Baneshwor · Today, 2 PM", "बानेश्वर · आज दिउँसो २ बजे")}
                  </span>
                </div>
                <div className="mt-2 text-xs font-semibold text-slate-300">
                  {tx("Estimated Budget:", "अनुमानित बजेट:")}{" "}
                  <span className="text-amber-300 font-bold">NPR 1,500</span>
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-full">
                {tx("3 nearby pros", "३ नजिकैका कामदार")}
              </span>
            </div>
          </div>

          {/* Nearby Matching Workers List */}
          <div className="relative mt-4">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2.5 px-1">
              <span>{tx("Nearby Verified Workers (Sorted by Distance)", "नजिकैका प्रमाणित कामदार (दुरी अनुसार)")}</span>
              <span>{tx("Direct Rate", "सिधा दर")}</span>
            </div>

            <div className="space-y-2.5">
              {SAMPLE_NEARBY_MATCHES.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 px-3.5 py-2.5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full ${m.avatarBg} text-white text-xs font-extrabold flex items-center justify-center shrink-0`}
                    >
                      {m.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{m.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {m.rating}
                        </span>
                        <span>·</span>
                        <span className="text-emerald-400 font-semibold">{m.distance}</span>
                        <span className="hidden sm:inline">· {tx(m.trade, m.tradeNe)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-extrabold text-amber-300">{m.rate}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {m.badge === "KYC" ? "✓ KYC" : tx("Nearest", "सबैभन्दा नजिक")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card Footer Action Strip */}
          <div className="relative mt-4 pt-3.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-400">
              {stats.openJobsCount > 0 || stats.workersCount > 0 ? (
                <span>
                  <strong className="text-white">{stats.workersCount}</strong> {tx("workers", "कामदार")} ·{" "}
                  <strong className="text-white">{stats.openJobsCount}</strong> {tx("open gigs live", "खुला कामहरू")}
                </span>
              ) : (
                <span>{tx("Pay via eSewa, Khalti or Cash", "eSewa, Khalti वा नगद भुक्तानी")}</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/rate-guide"
                className="text-slate-300 hover:text-white font-semibold transition-colors"
              >
                {tx("Rate Guide", "दर गाइड")}
              </Link>
              <Link
                href="/workers"
                className="inline-flex items-center gap-1 font-bold text-[#f85f0a] hover:text-orange-400 transition-colors"
              >
                {tx("Browse Directory", "निर्देशिका हेर्नुहोस्")}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* ── Real Worker Photo Slider View ── */
        <div className="relative h-[340px] sm:h-[420px] lg:h-[460px]">
          <div className="absolute inset-0 rounded-3xl overflow-hidden shadow-[0px_20px_50px_0px_rgba(0,0,0,0.18)] ring-[5px] ring-white dark:ring-slate-800 z-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={current}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.5, ease: "easeInOut" }}
                className="absolute inset-0"
              >
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  className="object-cover"
                  sizes="560px"
                  priority={current === 0}
                />
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/60 to-transparent" />
              </motion.div>
            </AnimatePresence>

            {/* Label badge — bottom of photo */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`label-${current}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="absolute bottom-5 left-5 right-5 bg-white dark:bg-slate-900/95 backdrop-blur-sm rounded-[14px] px-3.5 py-3 flex items-center justify-between shadow-xl z-20"
              >
                <div className="flex items-center gap-2.5">
                  <div className={`w-8 h-8 rounded-xl ${slide.iconBg} flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`w-4 h-4 ${slide.iconColor}`} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0f172a] dark:text-white">
                      {tx(slide.label, slide.labelNe)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-2.5 h-2.5" /> {tx(slide.sublabel, slide.sublabelNe)}
                    </div>
                  </div>
                </div>
                {slide.available && (
                  <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full">
                    {tx("Available", "उपलब्ध")}
                  </span>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Slide dot indicators */}
            <div className="absolute top-4 right-4 flex gap-1.5 z-20">
              {HERO_SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`View slide ${i + 1}`}
                  onClick={() => setCurrent(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    i === current ? "w-6 bg-white" : "w-1.5 bg-white/50"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default function HomeView({
  ads = [],
  stats = { workersCount: 0, verifiedWorkersCount: 0, openJobsCount: 0, completedJobsCount: 0 },
}: {
  ads?: PublicAdItem[];
  stats?: LandingStats;
}) {
  const { tx } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "true";
  const [showBanner, setShowBanner] = useState(justRegistered);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [searchTarget, setSearchTarget] = useState<"WORKERS" | "JOBS">("WORKERS");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [categoryTarget, setCategoryTarget] = useState<"WORKERS" | "JOBS">("WORKERS");
  const [activeChat, setActiveChat] = useState<{
    conversationId: string;
    recipientName: string;
    recipientPhoto?: string | null;
    recipientPhone?: string | null;
    recipientRole?: string;
    recipientVerified?: boolean;
  } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setIsLoggedIn(true);
        setCurrentUserId(data.user.id);
      }
    });
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (selectedDistrict !== "ALL") params.set("district", selectedDistrict);
    const qs = params.toString();
    const base = searchTarget === "WORKERS" ? "/workers" : "/jobs";
    router.push(qs ? `${base}?${qs}` : base);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col selection:bg-orange-500 selection:text-white transition-colors duration-200 pb-16 sm:pb-0">
      {/* Registration Success Banner Toast */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md bg-emerald-600 dark:bg-emerald-700 text-white rounded-2xl shadow-xl shadow-emerald-600/30 p-4 flex items-center justify-between gap-3 border border-emerald-500"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-sm">{tx("Welcome to KamGhar", "कामघरमा स्वागत छ")}</p>
                <p className="text-xs text-emerald-100">
                  {tx("Your account is ready. Explore nearby jobs or post work.", "तपाईंको खाता तयार छ। नजिकैका काम खोज्नुहोस् वा पोस्ट गर्नुहोस्।")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBanner(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-emerald-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global App Header with Responsive Mobile Navigation */}
      <AppHeader fixed badgeText="काम घर" badgeTextNe="काम घर" isLoggedIn={isLoggedIn} />

      <main className="flex-1 pt-16">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-[#f8fafc] dark:bg-slate-950 pt-4 pb-0 sm:pt-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center py-6 lg:py-10">
              {/* ── Left Column: Headline, Quick Search & CTAs ── */}
              <div className="flex flex-col items-start">
                {/* Live badge */}
                <motion.div
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ffebd8] dark:bg-orange-950/60 border border-[#fbd1ae] dark:border-orange-800/70 text-[#b43f00] dark:text-orange-200 text-xs font-bold mb-4 shadow-sm"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-600" />
                  </span>
                  <MapPin className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                  {tx("Hyperlocal Gig & Freelance Marketplace · Nepal", "नेपालको स्थानीय गिग र सेवा बजार")}
                </motion.div>

                {/* Headline */}
                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.08 }}
                  className="text-4xl sm:text-5xl xl:text-[64px] font-extrabold text-[#0f172a] dark:text-white tracking-[-0.02em] leading-[1.06]"
                >
                  <span className="block">{tx("Find work.", "काम खोज्नुहोस्।")}</span>
                  <span className="relative block text-[#f85f0a]">
                    {tx("Hire talent.", "जनशक्ति रोज्नुहोस्।")}
                    <motion.svg
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.7, delay: 0.5, ease: "easeOut" }}
                      className="absolute -bottom-2 left-0 w-full"
                      viewBox="0 0 300 12"
                      fill="none"
                      preserveAspectRatio="none"
                    >
                      <motion.path
                        d="M2 9 Q75 3 150 7 Q225 11 298 5"
                        stroke="#f85f0a"
                        strokeWidth="3"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </motion.svg>
                  </span>
                  <span className="block">{tx("Near you in Nepal.", "तपाईंको नजिकै नेपालमा।")}</span>
                </motion.h1>

                {/* Subheading */}
                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.16 }}
                  className="mt-4 sm:mt-5 text-base sm:text-[17px] text-[#475569] dark:text-slate-400 leading-[1.6] max-w-[540px]"
                >
                  {tx(
                    "Electricians, plumbers, tutors, designers — connect directly with nearby verified pros or browse open gigs sorted by distance.",
                    "इलेक्ट्रीसियन, प्लम्बर, शिक्षक, डिजाइनर — तपाईंको स्थान नजिकका प्रमाणित कामदारहरूसँग सिधै जोडिनुहोस् वा काम खोज्नुहोस्।"
                  )}
                </motion.p>

                {/* ── Hero Quick Search Bar (Sajilo Sewa-inspired actionability) ── */}
                <form
                  onSubmit={handleHeroSearch}
                  className="mt-5 w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg shadow-slate-900/5 p-2.5"
                >
                  <div className="flex items-center gap-1.5 mb-2 px-1">
                    <button
                      type="button"
                      onClick={() => setSearchTarget("WORKERS")}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        searchTarget === "WORKERS"
                          ? "bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/60"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      {tx("Find Workers", "कामदार खोज्नुहोस्")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSearchTarget("JOBS")}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        searchTarget === "JOBS"
                          ? "bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/60"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      {tx("Browse Open Gigs", "खुला काम हेर्नुहोस्")}
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={tx(
                          "What do you need? (e.g. Plumber, Tutor, Flyer)",
                          "कुन सेवा चाहिन्छ? (जस्तै: प्लम्बर, ट्युसन)"
                        )}
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <select
                      aria-label={tx("Select District", "जिल्ला छान्नुहोस्")}
                      value={selectedDistrict}
                      onChange={(e) => setSelectedDistrict(e.target.value)}
                      className="sm:w-40 px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="ALL">{tx("All Nepal", "नेपालभरि")}</option>
                      {NEPAL_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>

                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-[#f85f0a] hover:bg-orange-600 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Search className="w-4 h-4" />
                      <span>{tx("Search", "खोज्नुहोस्")}</span>
                    </button>
                  </div>

                  {/* Quick-click prompt chips */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[11px] font-medium text-slate-400 mr-0.5">
                      {tx("Popular:", "लोकप्रिय:")}
                    </span>
                    {QUICK_SEARCH_CHIPS.map((chip) => (
                      <Link
                        key={chip.query}
                        href={
                          searchTarget === "WORKERS"
                            ? `/workers?skill=${encodeURIComponent(chip.query)}`
                            : `/jobs?search=${encodeURIComponent(chip.query)}`
                        }
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-orange-950/60 hover:text-orange-700 dark:hover:text-orange-300 transition-colors"
                      >
                        {tx(chip.label, chip.labelNe)}
                      </Link>
                    ))}
                  </div>
                </form>

                {/* Dual-sided Role CTAs */}
                <div className="mt-5 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                  <Link
                    href="/register?role=worker"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#0f172a] dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 rounded-[14px] font-bold shadow-sm transition-all text-sm w-full sm:w-auto"
                  >
                    <Briefcase className="w-4 h-4" />
                    {tx("I Want to Work", "म काम गर्न चाहन्छु")}
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    href="/register?role=recruiter"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0f172a] dark:text-white border border-[#e2e8f0] dark:border-slate-700 rounded-[14px] font-bold transition-all text-sm w-full sm:w-auto"
                  >
                    <Users className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                    {tx("I Need to Hire", "मलाई कामदार चाहिन्छ")}
                  </Link>
                </div>

                {/* Trust pills */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    { icon: Check, label: tx("Zero Commission", "शून्य कमिसन"), color: "text-emerald-500" },
                    { icon: MapPin, label: tx("GPS Matching", "जीपीएस म्याचिङ"), color: "text-emerald-500" },
                    { icon: ShieldCheck, label: tx("Verified Profiles", "प्रमाणित प्रोफाइल"), color: "text-emerald-500" },
                  ].map(({ icon: Icon, label, color }) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800/80 border border-[#e2e8f0] dark:border-slate-700 text-[#475569] dark:text-slate-300 text-xs font-semibold"
                    >
                      <Icon className={`w-3.5 h-3.5 ${color}`} />
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              {/* ── Right Column: Live Match Preview UI + Photo Slider ── */}
              <HeroShowcase stats={stats} />
            </div>

            {/* ── Hero Sponsored Ad Slot (shown directly in Hero when active) ── */}
            <SponsoredAdsSection ads={ads} variant="landing" />

            {/* ── Truthful Stats / Trust Bar ── */}
            <div className="mt-4 lg:mt-0 border-t border-slate-200/80 dark:border-slate-800 py-5">
              <div className="flex flex-wrap items-center justify-center lg:justify-between gap-5 text-sm">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {tx("Zero commission", "शून्य कमिसन")}
                  </span>{" "}
                  {tx("for workers — keep 100% of earnings", "कामदारका लागि — १००% कमाइ आफ्नै")}
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                  {tx("Coverage across", "उपलब्ध")}{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-200 mx-0.5">
                    {tx("77 districts", "७७ जिल्ला")}
                  </span>{" "}
                  {tx("of Nepal", "नेपालभरि")}
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
                  {stats.workersCount > 0 ? (
                    <span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {stats.workersCount}
                      </span>{" "}
                      {tx("registered workers", "दर्ता कामदार")} ·{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {stats.openJobsCount}
                      </span>{" "}
                      {tx("open gigs", "खुला कामहरू")}
                    </span>
                  ) : (
                    <span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {tx("Verified", "प्रमाणित")}
                      </span>{" "}
                      {tx("worker profiles & reviews", "कामदार प्रोफाइल र समीक्षा")}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Service Categories Grid (Sajilo Sewa / HomeSewa / Bhetayo clarity) ── */}
        <section className="py-16 bg-white dark:bg-slate-900/40 border-t border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-2">
                  {tx("All Sectors, One Map", "सबै सेवा एकै ठाउँमा")}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {tx("Explore services & local gigs", "सेवा र स्थानीय कामहरू छान्नुहोस्")}
                </h2>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setCategoryTarget("WORKERS")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    categoryTarget === "WORKERS"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tx("Hire Local Pros", "कामदार खोज्नुहोस्")}
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryTarget("JOBS")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    categoryTarget === "JOBS"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tx("Find Open Gigs", "खुला काम हेर्नुहोस्")}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const href =
                  categoryTarget === "WORKERS"
                    ? `/workers?skill=${encodeURIComponent(cat.workerSkill)}`
                    : `/jobs?category=${encodeURIComponent(cat.jobCategory)}`;

                return (
                  <Link
                    key={cat.name}
                    href={href}
                    className="group rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-orange-400 dark:hover:border-orange-500/70 p-5 transition-all hover:shadow-md flex flex-col justify-between"
                  >
                    <div>
                      <div className={`w-10 h-10 rounded-xl ${cat.accent} flex items-center justify-center mb-4`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                        {tx(cat.name, cat.nameNe)}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {tx(cat.desc, cat.descNe)}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <span>
                        {categoryTarget === "WORKERS"
                          ? tx("Browse pros", "कामदार हेर्नुहोस्")
                          : tx("Browse gigs", "काम हेर्नुहोस्")}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-orange-500 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Fair Rate Guide Banner */}
            <div className="mt-6 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 dark:from-orange-950/40 dark:via-slate-900 dark:to-orange-950/30 border border-orange-200/80 dark:border-orange-800/50 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#f85f0a] text-white flex items-center justify-center shrink-0">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {tx("Not sure what a task should cost? Check our NPR Rate Guide", "कामको उचित ज्याला कति पर्ला? हाम्रो दर गाइड हेर्नुहोस्")}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {tx(
                      "Transparent Kathmandu Valley & Outside Valley benchmark rates before you post or negotiate.",
                      "काम पोस्ट गर्नुअघि वा मोलमोलाइ गर्नुअघि काठमाडौं र बाहिरी जिल्लाको पारदर्शी दर हेर्नुहोस्।"
                    )}
                  </p>
                </div>
              </div>
              <Link
                href="/rate-guide"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-300 dark:border-orange-700 text-xs font-bold text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-950/60 transition-colors shrink-0"
              >
                <span>{tx("Open Rate Guide (कति पर्ला?)", "दर गाइड खोल्नुहोस्")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── Origin story / zig-zag ── */}
        <section className="py-20 bg-slate-50 dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-lg mb-16">
              <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-2">
                {tx("Why KamGhar exists", "कामघर किन बनाइयो?")}
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
                {tx(
                  "Rohan spent 3 days idle with a fully-charged drill and no one to call him.",
                  "रोहनसँग काम गर्ने उपकरण थियो, तर काम बोलाउने कोही थिएन।"
                )}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-base mt-4 leading-relaxed">
                {tx(
                  "He's a licensed electrician in Lalitpur. Knows his trade cold. But the only way people found workers in his neighborhood was word of mouth — and that week, the word hadn't reached him. We built KamGhar so that never happens again.",
                  "ललितपुरका दक्ष कामदारहरूले पनि कहिलेकाहीँ काम पाउन मुस्किल हुन्थ्यो। कामघरले सीप भएका कामदार र काम दिने ग्राहकलाई सिधै जोड्छ ताकि कोही पनि खाली बस्न नपरोस्।"
                )}
              </p>
            </div>

            <div className="space-y-16">
              {/* Step 1 — text left */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                <div>
                  <span className="text-6xl font-black text-slate-200 dark:text-slate-800 select-none leading-none block mb-4">01</span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                    {tx("You drop a pin, not a form.", "फारम होइन, सिधै नक्सामा स्थान छान्नुहोस्।")}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-4">
                    {tx(
                      "No resume uploads. No cover letters. Open the map, drag to your location — Baneshwor, Patan, Bhaktapur, Pokhara — and workers within your chosen radius appear instantly sorted by distance.",
                      "बायोडाटा भर्नु पर्दैन। आफ्नो स्थान छान्नुहोस् र नजिकैका कामदारहरूलाई दुरी अनुसार तत्काल सम्पर्क गर्नुहोस्।"
                    )}
                  </p>
                  <p className="text-slate-500 dark:text-slate-500 text-xs">
                    {tx("Search radius:", "खोज्ने दायरा:")}{" "}
                    <strong className="text-slate-700 dark:text-slate-300">{tx("1 km to 20 km around you.", "तपाईंको १ देखि २० किमी वरिपरि।")}</strong>
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4">
                    <MapPin className="w-4 h-4 text-orange-500" />
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {tx("Showing workers within 3 km", "३ किमी भित्रका कामदारहरू")}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {[
                      { name: "Suraj Tamang", trade: "Electrician", dist: "0.8 km", rate: "NPR 900/hr" },
                      { name: "Bikash Rai", trade: "Plumber", dist: "1.4 km", rate: "NPR 750/hr" },
                      { name: "Sunita Shrestha", trade: "Home Cleaning", dist: "2.1 km", rate: "NPR 600/hr" },
                    ].map((w) => (
                      <div key={w.name} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">{w.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{w.trade} · {w.dist}</div>
                        </div>
                        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">{w.rate}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 2 — text right */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm md:order-1 order-2">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-3">
                    {tx("Sample Gig Post · Chabahil, Kathmandu", "उदाहरण काम पोस्ट · चाबहिल, काठमाडौं")}
                  </p>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                    {tx("Electrical wiring for new flat — Chabahil", "नयाँ फ्ल्याटको वायरिङ काम — चाबहिल")}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    {tx("2-bedroom flat, full wiring needed. Must have own tools. Budget NPR 4,500.", "२ बेडरूम फ्ल्याटको पूर्ण वायरिङ। औजार आफ्नै हुनुपर्ने। बजेट रु. ४,५००।")}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">{tx("Direct applications from nearby pros", "नजिकका कामदारबाट सिधै आवेदन")}</span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                      {tx("Matched", "म्याच भयो")}
                    </span>
                  </div>
                </div>
                <div className="md:order-2 order-1">
                  <span className="text-6xl font-black text-slate-200 dark:text-slate-800 select-none leading-none block mb-4">02</span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                    {tx("Post a job in under 2 minutes.", "२ मिनेटमै नयाँ काम पोस्ट गर्नुहोस्।")}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-4">
                    {tx(
                      "Describe the work (or attach a voice note), set a budget using our Rate Guide, and drop your location. Workers near you see it immediately — no call center delays.",
                      "कामको विवरण लेख्नुहोस्, बजेट तोक्नुहोस् र स्थान राख्नुहोस्। नजिकका दक्ष कामदारहरूले तुरुन्तै देख्नेछन् र आवेदन दिन सक्नेछन्।"
                    )}
                  </p>
                </div>
              </div>

              {/* Step 3 — text left */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                <div>
                  <span className="text-6xl font-black text-slate-200 dark:text-slate-800 select-none leading-none block mb-4">03</span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                    {tx("Workers keep everything they earn.", "कामदारले आफ्नो सबै कमाइ आफै राख्छन्।")}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-4">
                    {tx(
                      "Most platforms take 15–30% per job. We charge workers nothing. Ever. The NPR 850/hr you agree on is the NPR 850/hr they receive — settled directly via eSewa, Khalti, or cash.",
                      "अन्य प्लेटफर्महरूले १५-३०% कमिसन काट्छन्। कामघरमा कामदारहरूको कुनै पनि कमिसन काटिँदैन। सम्पूर्ण पारिश्रमिक आफ्नै हुन्छ।"
                    )}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-orange-500 to-amber-500 rounded-3xl p-6 shadow-lg shadow-orange-500/20">
                  <div className="text-white/80 text-xs font-semibold mb-3">
                    {tx("Example take-home comparison", "आम्दानी तुलना उदाहरण")}
                  </div>
                  <div className="text-4xl font-extrabold text-white mb-1">NPR 15,000</div>
                  <div className="text-orange-100 text-sm mb-5">
                    {tx("agreed across local weekly gigs", "साप्ताहिक कामबाट तय गरिएको रकम")}
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-orange-100">{tx("Gross from jobs", "कुल आम्दानी")}</span>
                      <span className="text-white font-bold">NPR 15,000</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-orange-100">{tx("KamGhar commission", "कामघर कमिसन")}</span>
                      <span className="text-white font-bold">NPR 0</span>
                    </div>
                    <div className="border-t border-white/20 pt-2 flex justify-between text-sm">
                      <span className="text-white font-semibold">{tx("Worker take-home", "कामदारको हातमा")}</span>
                      <span className="text-white font-extrabold">NPR 15,000 (100%)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Bento features grid ── */}
        <section className="py-16 bg-white dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-md mb-12">
              <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {tx("Built for how Nepal actually works.", "नेपालको वास्तविक आवश्यकता अनुसार निर्मित।")}
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-3 leading-relaxed">
                {tx(
                  "No phone bank. No call center. Just an app that works in Kathmandu, Pokhara, and across Nepal — with eSewa, Khalti, and cash.",
                  "काठमाडौं होस् वा पोखरा, eSewa, Khalti वा नगद — नेपाली परिवेश अनुसार पूर्णतया उपयोगी।"
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-auto">
              {/* Large cell — GPS */}
              <div className="lg:col-span-2 bg-slate-900 dark:bg-slate-800 rounded-3xl p-8 text-white relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 w-52 h-52 rounded-full bg-orange-500/10 blur-3xl pointer-events-none" />
                <MapPin className="w-8 h-8 text-orange-400 mb-5" />
                <h3 className="text-xl font-bold mb-2">
                  {tx("GPS-first, not keyword-first.", "किर्ड होइन, सिधै स्थान (GPS) पहिलो।")}
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed max-w-md">
                  {tx(
                    "Other platforms sort by opaque relevance scores. We sort by real distance. A plumber 900 metres away shows up before a plumber 15 km away.",
                    "अन्य प्लेटफर्मले अस्पष्ट एल्गोरिदम प्रयोग गर्छन्। हामी वास्तविक दुरी अनुसार कामदार र काम देखाउँछौं।"
                  )}
                </p>
                <div className="mt-6 flex items-center gap-6 text-sm">
                  <div>
                    <div className="text-2xl font-extrabold text-white">77</div>
                    <div className="text-slate-400 text-xs">{tx("districts covered", "जिल्ला समेटिएको")}</div>
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-white">1–20 km</div>
                    <div className="text-slate-400 text-xs">{tx("search radius", "खोज्ने दायरा")}</div>
                  </div>
                </div>
              </div>

              {/* Tall cell — no commission */}
              <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/60 rounded-3xl p-7 flex flex-col justify-between">
                <div>
                  <ShieldCheck className="w-7 h-7 text-orange-600 dark:text-orange-400 mb-4" />
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                    {tx('Zero cuts. Not "low fees." Zero.', "शून्य कमिसन। एक पैसा पनि कटौती हुँदैन।")}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {tx(
                      "Workers on KamGhar earn their full agreed rate. We sustain the platform through optional job boosts and featured spotlights.",
                      "कामदारहरूले आफूले तय गरेको पूरा ज्याला पाउँछन्। प्लेटफर्म वैकल्पिक विज्ञापन र बुस्टबाट चल्छ।"
                    )}
                  </p>
                </div>
                <div className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                  {tx("Optional boosts start at NPR 150 via eSewa / Khalti.", "वैकल्पिक बुस्ट रु. १५० बाट सुरु।")}
                </div>
              </div>

              {/* Small cell — safety */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-3xl p-7">
                <ShieldCheck className="w-6 h-6 text-emerald-500 mb-3" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                  {tx("KYC & Work Safety SOS.", "नागरिकता KYC र सुरक्षा SOS।")}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  {tx(
                    "Citizenship/ID verification badges, pre-work safety checklists, and 1-tap Nepal emergency contacts built in.",
                    "नागरिकता प्रमाणीकरण, काम पूर्व सुरक्षा जाँच र आपतकालीन नेपाल प्रहरी/एम्बुलेन्स सम्पर्क।"
                  )}
                </p>
              </div>

              {/* Small cell — payment */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-3xl p-7">
                <Zap className="w-6 h-6 text-amber-500 mb-3" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                  {tx("Pay how you pay.", "तपाईंको सुविधा अनुसार भुक्तानी।")}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  {tx(
                    "eSewa, Khalti, bank transfer, or cash on completion. No forced digital wallet lock-in.",
                    "eSewa, Khalti, बैंक ट्रान्सफर वा काम सकिएपछि सिधै नगद भुक्तानी।"
                  )}
                </p>
              </div>

              {/* Wide cell — verified profiles */}
              <div className="bg-slate-900 dark:bg-slate-800 rounded-3xl p-7 text-white">
                <Users className="w-6 h-6 text-emerald-400 mb-4" />
                <h3 className="text-base font-bold mb-2">
                  {tx("Profiles that actually tell you something.", "स्पष्ट र भरपर्दो कामदार प्रोफाइल।")}
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  {tx(
                    "Every worker profile shows their trade, hourly rate, map location, weekly availability calendar, completed gigs, and authentic client reviews.",
                    "हरेक प्रोफाइलमा सीप, घण्टाको दर, नक्सामा स्थान, साप्ताहिक उपलब्धता र वास्तविक समीक्षा देखिन्छ।"
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Notebook / Journal Section (Field Notes & Community Sticky Notes) ── */}
        <HomeNotebook />
      </main>

      {/* ── Complete Trust Footer (Bhetayo & Sajilo Sewa-inspired transparency) ── */}
      <footer className="bg-slate-900 dark:bg-black text-slate-400 pt-14 pb-24 sm:pb-12 text-sm border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-800/80">
            {/* Brand Column */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="font-extrabold text-white text-lg">
                  Kam<span className="text-[#f85f0a]">Ghar</span>
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold">
                  काम घर
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                {tx(
                  "Nepal's hyperlocal gig & skilled worker marketplace. Direct connections across 77 districts with 0% worker commission.",
                  "नेपालको स्थानीय गिग तथा दक्ष कामदार बजार। ७७ जिल्लामा शून्य कमिसनसहित सिधा सम्पर्क।"
                )}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="px-2 py-1 rounded-md bg-slate-800/90 text-emerald-400 font-semibold">eSewa</span>
                <span className="px-2 py-1 rounded-md bg-slate-800/90 text-purple-400 font-semibold">Khalti</span>
                <span className="px-2 py-1 rounded-md bg-slate-800/90 text-amber-400 font-semibold">{tx("Cash", "नगद")}</span>
              </div>
            </div>

            {/* Marketplace Links */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                {tx("Marketplace", "बजार")}
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link href="/jobs" className="hover:text-white transition-colors">
                    {tx("Browse Jobs & Gigs", "खुला कामहरू हेर्नुहोस्")}
                  </Link>
                </li>
                <li>
                  <Link href="/workers" className="hover:text-white transition-colors">
                    {tx("Find Local Workers", "कामदार खोज्नुहोस्")}
                  </Link>
                </li>
                <li>
                  <Link href="/rate-guide" className="hover:text-white transition-colors">
                    {tx("Nepal Rate Guide (कति पर्ला?)", "दर गाइड (कति पर्ला?)")}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-white transition-colors">
                    {tx("Join Free (Worker / Recruiter)", "निःशुल्क दर्ता हुनुहोस्")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Trust & Legal Links */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                {tx("Trust & Legal", "विश्वास र नियम")}
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link href="/safety" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {tx("Safety & KYC Guidelines", "सुरक्षा र KYC नियम")}
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                    <HelpCircle className="w-3.5 h-3.5 text-orange-400" />
                    {tx("Frequently Asked Questions", "बारम्बार सोधिने प्रश्नहरू")}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    {tx("Privacy Policy", "गोपनीयता नीति")}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    {tx("Terms of Service", "सेवाका सर्तहरू")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Support Info */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                {tx("Support", "सहायता")}
              </h4>
              <ul className="space-y-2.5 text-xs">
                <li className="flex items-center gap-2 text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>{tx("Kathmandu Valley, Nepal", "काठमाडौं उपत्यका, नेपाल")}</span>
                </li>
                <li className="flex items-center gap-2 text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>{tx("Support: 8:00 AM – 8:00 PM NPT", "सहायता: बिहान ८ – बेलुका ८ बजे")}</span>
                </li>
                <li className="flex items-center gap-2 text-slate-400">
                  <Mail className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <a href="mailto:support@kamghar.com.np" className="hover:text-white transition-colors">
                    support@kamghar.com.np
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>© 2026 KamGhar · {tx("Built in Kathmandu, Nepal", "काठमाडौं, नेपालमा निर्मित")}</span>
            <span>{tx("Direct Peer-to-Peer Marketplace · 0% Worker Commission", "सिधा पियर-टु-पियर बजार · ०% कामदार कमिसन")}</span>
          </div>
        </div>
      </footer>

      {/* In-App Direct Chat Modal when triggered from a message notification */}
      {activeChat && (
        <ChatModal
          isOpen={!!activeChat}
          onClose={() => setActiveChat(null)}
          conversationId={activeChat.conversationId}
          recipientName={activeChat.recipientName}
          recipientRole={activeChat.recipientRole}
          recipientPhoto={activeChat.recipientPhoto}
          recipientPhone={activeChat.recipientPhone}
          recipientVerified={activeChat.recipientVerified}
          currentUserId={currentUserId}
        />
      )}
    </div>
  );
}
