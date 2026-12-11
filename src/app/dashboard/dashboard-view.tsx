"use client";

import { useState, useEffect, useMemo, useRef, useCallback, startTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import {
  MapPin,
  Briefcase,
  Star,
  LogOut,
  Settings,
  Plus,
  ArrowRight,
  Zap,
  Users,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  User,
  Sparkles,
  Trash2,
  Flame,
  Check,
  X,
  AlertCircle,
  Search,
  Eye,
  Phone,
  Mail,
  MessageSquare,
  Loader2,
  Camera,
  KeyRound,
  EyeOff,
  Upload,
  ExternalLink,
  Navigation,
  MessageCircle,
  Copy,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Award,
  Radio,
  Mic,
  QrCode,
  Receipt,
  TrendingUp,
  Wallet,
  Banknote,
  Menu,
  Building2,
} from "lucide-react";
import DashboardSidebar, { type DashboardTab } from "@/components/dashboard-sidebar";
import ThemeToggle from "@/components/theme-toggle";
import LanguageToggle from "@/components/language-toggle";
import NotificationDropdown from "@/components/notification-dropdown";
import { useLanguage } from "@/components/language-provider";
import { usePostJobModal } from "@/components/post-job-modal-provider";
import SponsoredAdsSection from "@/components/sponsored-ads-section";
import type { PublicAdItem } from "@/app/actions/ads";
import LiveRouteTrackerModal from "@/components/live-route-tracker-modal";
import { VoiceNotePlayer } from "@/components/voice-note";
import UploadcareImageUploader from "@/components/uploadcare-image-uploader";
import BoostPaymentModal from "@/components/boost-payment-modal";
import JobCompletionReceiptModal from "@/components/job-completion-receipt-modal";
import WorkerVisitingCardModal from "@/components/worker-visiting-card-modal";
import SafetyToolkitModal from "@/components/safety-toolkit-modal";
import { getJobWhatsAppUrl, getWorkerWhatsAppUrl } from "@/lib/whatsapp";
import { getRemainingBoostInfo } from "@/lib/boost";
import { getGoogleMapsDirectionsUrl } from "@/lib/geo";
import { getApproximateBsDate } from "@/lib/nepali-date";
import { SKILL_CATEGORIES } from "@/lib/constants";
import {
  usePostgresChanges,
  useDebouncedRealtimeCallback,
} from "@/lib/supabase/realtime";
import { signOutUser } from "@/app/actions/auth";
import { updateJobStatus, deleteJob, updateApplicationStatus, workerSafetyCheckIn } from "@/app/actions/job";
import {
  updateUserProfileSettings,
  changeAccountPassword,
  uploadWorkerCV,
  removeWorkerCV,
  sendPhoneOtp,
  verifyPhoneOtp,
  toggleWorkerAvailability,
  updateWorkerAvailabilitySchedule,
  toggleUrgentAlertsPreference,
  requestBackgroundCheck,
  submitKycVerification,
} from "@/app/actions/profile";
import AvailabilityCalendar, {
  parseAvailabilitySchedule,
} from "@/components/availability-calendar";
import ChatModal from "@/components/chat-modal";
import RateWorkerModal from "@/components/rate-worker-modal";
import type { MessageItem } from "@/app/actions/chat";
import { getWorkerTier } from "@/lib/constants";
type JobApplicant = {
  id: string;
  status: string;
  coverNote?: string | null;
  proposedRate?: number | null;
  audioUrl?: string | null;
  createdAt: Date;
  worker: {
    id: string;
    email: string;
    phone: string | null;
    phoneVerified?: boolean;
    workerProfile: {
      name: string;
      bio: string | null;
      skills: string[];
      hourlyRate: number | null;
      rating: number;
      reviewCount: number;
      latitude?: number | null;
      longitude?: number | null;
      address: string | null;
      profilePhotoUrl: string | null;
      cvUrl?: string | null;
      kycStatus?: string | null;
      completedJobs?: number;
    } | null;
    _count?: {
      reviewsReceived?: number;
      applications?: number;
    };
  };
};

type JobReview = {
  id: string;
  targetUserId: string;
  rating: number;
  comment: string | null;
  createdAt?: Date | string;
};

type Job = {
  id: string;
  title: string;
  address: string;
  status: string;
  category: string;
  urgency?: string;
  budget?: number | null;
  audioUrl?: string | null;
  isBoosted?: boolean;
  boostedUntil?: Date | string | null;
  createdAt: Date;
  reviews?: JobReview[];
  applications?: JobApplicant[];
};

type Application = {
  id: string;
  status: string;
  createdAt: Date;
  proposedRate?: number | null;
  coverNote?: string | null;
  audioUrl?: string | null;
  workerCheckedInAt?: Date | string | null;
  workerCheckedOutAt?: Date | string | null;
  emergencyContactPhone?: string | null;
  job: {
    id: string;
    title: string;
    description?: string | null;
    address: string;
    latitude?: number | null;
    longitude?: number | null;
    audioUrl?: string | null;
    status: string;
    budget?: number | null;
    category?: string;
    urgency?: string;
    isBoosted?: boolean;
    boostedUntil?: Date | string | null;
    recruiter?: {
      id: string;
      email: string;
      phone: string | null;
      recruiterProfile: {
        name: string;
        businessName: string | null;
        address: string | null;
        profilePhotoUrl: string | null;
      } | null;
    } | null;
  };
};

type UserWithProfile = {
  id: string;
  email: string;
  phone: string | null;
  phoneVerified?: boolean;
  role: string;
  workerProfile: {
    name: string;
    bio: string | null;
    skills: string[];
    hourlyRate: number | null;
    rating: number;
    reviewCount: number;
    address: string | null;
    profilePhotoUrl: string | null;
    cvUrl?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    isAvailableNow?: boolean;
    availabilitySchedule?: unknown;
    urgentAlertsEnabled?: boolean;
    backgroundCheckStatus?: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
    backgroundCheckedAt?: Date | string | null;
    isFeatured?: boolean;
    featuredUntil?: Date | string | null;
    kycStatus?: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
    kycDocumentType?: "CITIZENSHIP" | "NATIONAL_ID" | "PAN_OR_LICENSE" | null;
    kycDocumentNumber?: string | null;
    kycDocumentUrl?: string | null;
    kycVerifiedAt?: Date | null;
  } | null;
  recruiterProfile: {
    name: string;
    businessName: string | null;
    address: string | null;
    profilePhotoUrl: string | null;
    kycStatus?: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
    kycDocumentType?: "CITIZENSHIP" | "NATIONAL_ID" | "PAN_OR_LICENSE" | null;
    kycDocumentNumber?: string | null;
    kycDocumentUrl?: string | null;
    kycVerifiedAt?: Date | null;
  } | null;
  postedJobs: Job[];
  applications: Application[];
};

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } },
};

const STATUS_COLORS: Record<string, string> = {
  APPLIED: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  ACCEPTED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  DECLINED: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  COMPLETED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
  OPEN: "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
  MATCHED: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  CLOSED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full ${
        STATUS_COLORS[status] ?? "bg-slate-100 text-slate-500"
      }`}
    >
      {status.toLowerCase()}
    </span>
  );
}

export default function DashboardView({
  user,
  ads = [],
}: {
  user: UserWithProfile;
  ads?: PublicAdItem[];
}) {
  const { lang, t, tx } = useLanguage();
  const { openPostJobModal } = usePostJobModal();
  const router = useRouter();
  const searchParams = useSearchParams();

  const justPosted = searchParams.get("posted") === "true";
  const broadcastCount = searchParams.get("broadcast");
  const workerPostRestricted = searchParams.get("error") === "worker_post_restricted";

  const [showPostedBanner, setShowPostedBanner] = useState(justPosted);
  const [showRestrictedBanner, setShowRestrictedBanner] = useState(workerPostRestricted);
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>(() => {
    const tabParam = searchParams.get("tab") as DashboardTab | null;
    if (
      tabParam &&
      ["overview", "applications", "jobs", "earnings"].includes(tabParam)
    ) {
      return tabParam;
    }
    return "overview";
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  // Profile Settings Modal state (declared before tab/url effects)
  const [showSettingsModal, setShowSettingsModal] = useState(() => {
    const tabParam = searchParams.get("tab");
    return tabParam === "kyc" || tabParam === "settings";
  });
  const [settingsTab, setSettingsTab] = useState<"profile" | "documents" | "kyc" | "password">(() => {
    return searchParams.get("tab") === "kyc" ? "kyc" : "profile";
  });

  useEffect(() => {
    const tabParam = searchParams.get("tab") as DashboardTab | null;
    if (!tabParam) return;
    const timer = setTimeout(() => {
      if (tabParam === "kyc") {
        setSettingsTab("kyc");
        setShowSettingsModal(true);
      } else if (tabParam === "settings") {
        setSettingsTab("profile");
        setShowSettingsModal(true);
      } else if (
        ["overview", "applications", "jobs", "earnings"].includes(
          tabParam
        )
      ) {
        setDashboardTab(tabParam);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams]);

  const handleTabSelect = (tab: DashboardTab) => {
    if (tab === "kyc") {
      setSettingsTab("kyc");
      setShowSettingsModal(true);
      return;
    }
    if (tab === "settings") {
      setSettingsTab("profile");
      setShowSettingsModal(true);
      return;
    }
    setDashboardTab(tab);
  };

  const [jobFilter, setJobFilter] = useState<"ALL" | "OPEN" | "COMPLETED">("ALL");
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  // Local state for recruiter posted jobs to allow instant optimistic updates & synchronization
  const [postedJobs, setPostedJobs] = useState<Job[]>(user.postedJobs ?? []);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPostedJobs(user.postedJobs ?? []);
    }, 0);
    return () => clearTimeout(timer);
  }, [user.postedJobs]);

  const [deleteJobModal, setDeleteJobModal] = useState<{ id: string; title: string } | null>(null);
  const [isDeletingJob, setIsDeletingJob] = useState(false);
  const [deleteJobError, setDeleteJobError] = useState<string | null>(null);

  // Boost and Receipt modals
  const [boostModalData, setBoostModalData] = useState<{
    type: "BOOST_JOB" | "FEATURE_PROFILE";
    jobId?: string;
    itemTitle?: string;
  } | null>(null);

  const [receiptModalData, setReceiptModalData] = useState<{
    job: any;
    recruiter: any;
    worker: any;
    paidAmount?: number | null;
  } | null>(null);

  const [rateWorkerModalData, setRateWorkerModalData] = useState<{
    jobId: string;
    jobTitle: string;
    workerId: string;
    workerName: string;
    workerPhoto?: string | null;
    existingReview?: JobReview | null;
  } | null>(null);

  // Visiting card & Work Safety modals
  const [showVisitingCardModal, setShowVisitingCardModal] = useState(false);
  const [safetyModalData, setSafetyModalData] = useState<{
    jobTitle?: string;
    location?: string;
    contactName?: string;
    contactPhone?: string;
  } | null>(null);

  // Worker Financials & Monthly Ledger Calculations
  const completedApps = useMemo(
    () =>
      user.applications.filter(
        (a) =>
          a.status === "COMPLETED" ||
          (a.status === "ACCEPTED" && a.job.status === "COMPLETED")
      ),
    [user.applications]
  );

  const lifetimeEarnings = useMemo(
    () => completedApps.reduce((acc, a) => acc + (a.proposedRate || a.job.budget || 0), 0),
    [completedApps]
  );

  const thisMonthApps = useMemo(() => {
    const now = new Date();
    return completedApps.filter((a) => {
      const d = new Date(a.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [completedApps]);

  const thisMonthEarnings = useMemo(
    () => thisMonthApps.reduce((acc, a) => acc + (a.proposedRate || a.job.budget || 0), 0),
    [thisMonthApps]
  );

  const averageGigRate = useMemo(
    () =>
      completedApps.length > 0
        ? Math.round(lifetimeEarnings / completedApps.length)
        : user.workerProfile?.hourlyRate || 0,
    [completedApps.length, lifetimeEarnings, user.workerProfile?.hourlyRate]
  );

  const categoryEarnings = useMemo(() => {
    const map: Record<string, number> = {};
    completedApps.forEach((a) => {
      const cat = a.job.category || "General";
      const amt = a.proposedRate || a.job.budget || 0;
      map[cat] = (map[cat] || 0) + amt;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [completedApps]);

  // Live Route Tracking state
  const [activeLiveRoute, setActiveLiveRoute] = useState<{
    jobTitle: string;
    jobAddress: string;
    jobCoords: { lat: number; lng: number };
    worker: {
      id: string;
      name: string;
      phone?: string | null;
      photoUrl?: string | null;
      coords?: { lat: number; lng: number } | null;
      isVerified?: boolean;
      rating?: number;
      completedJobs?: number;
    };
    onOpenChat?: () => void;
  } | null>(null);

  // Worker Accepted Job Actions (Map & Direct Communication)
  const [expandedAppMapId, setExpandedAppMapId] = useState<string | null>(null);
  const [chatModalApp, setChatModalApp] = useState<Application | null>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [copiedPhone, setCopiedPhone] = useState(false);

  // In-App Chat Modal state
  const [chatLoadingId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<{
    conversationId?: string;
    targetUserId?: string;
    jobId?: string | null;
    recipientName: string;
    recipientRole?: string;
    recipientPhoto?: string | null;
    recipientPhone?: string | null;
    recipientVerified?: boolean;
    initialMessages?: MessageItem[];
    currentUserId?: string;
  } | null>(null);

  const handleOpenChat = (
    targetUserId: string,
    targetName: string,
    role?: string,
    photo?: string | null,
    phone?: string | null,
    verified?: boolean,
    jobId?: string | null
  ) => {
    setActiveChat({
      targetUserId,
      jobId,
      recipientName: targetName,
      recipientRole: role,
      recipientPhoto: photo,
      recipientPhone: phone,
      recipientVerified: verified,
      currentUserId: user.id,
    });
  };

  useEffect(() => {
    const chatParam = searchParams.get("chat");
    if (!chatParam) return;
    const timer = setTimeout(() => {
      setActiveChat((prev) =>
        prev
          ? prev
          : {
              conversationId: chatParam,
              recipientName: "Chat",
              currentUserId: user.id,
            }
      );
      router.replace("/dashboard", { scroll: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, user.id, router]);

  // Derived role helpers — used in initial state below
  const isWorker = user.role === "WORKER";
  const profile = isWorker ? user.workerProfile : user.recruiterProfile;
  const displayName = profile?.name ?? user.email.split("@")[0];
  const location = profile?.address;
  const workerBoostInfo = isWorker ? getRemainingBoostInfo(user.workerProfile?.featuredUntil, lang) : null;

  // 7-day activity metrics for the dashboard stats card chart
  const weeklyStatsChart = useMemo(() => {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const now = new Date();
    const dayBuckets: { day: string; count: number; isToday: boolean }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dayName = i === 0 ? "Today" : days[d.getDay()];

      let count = 0;
      if (isWorker) {
        count = (user.applications || []).filter((a) => {
          const appDate = new Date(a.createdAt);
          return (
            appDate.getDate() === d.getDate() &&
            appDate.getMonth() === d.getMonth() &&
            appDate.getFullYear() === d.getFullYear()
          );
        }).length;
      } else {
        const jobsCount = (postedJobs || []).filter((j) => {
          const jDate = new Date(j.createdAt);
          return (
            jDate.getDate() === d.getDate() &&
            jDate.getMonth() === d.getMonth() &&
            jDate.getFullYear() === d.getFullYear()
          );
        }).length;

        const appsCount = (postedJobs || []).reduce((acc, j) => {
          const matchingApps = (j.applications || []).filter((a) => {
            const aDate = new Date(a.createdAt);
            return (
              aDate.getDate() === d.getDate() &&
              aDate.getMonth() === d.getMonth() &&
              aDate.getFullYear() === d.getFullYear()
            );
          }).length;
          return acc + matchingApps;
        }, 0);

        count = jobsCount + appsCount;
      }

      dayBuckets.push({ day: dayName, count, isToday: i === 0 });
    }

    const totalThisWeek = dayBuckets.reduce((sum, b) => sum + b.count, 0);
    const maxCount = Math.max(...dayBuckets.map((b) => b.count), 2);

    return { dayBuckets, totalThisWeek, maxCount };
  }, [isWorker, user.applications, postedJobs]);

  // Worker live "Available Now" state
  const [isAvailableNow, setIsAvailableNow] = useState(user.workerProfile?.isAvailableNow ?? false);
  const [urgentAlertsEnabled, setUrgentAlertsEnabled] = useState(user.workerProfile?.urgentAlertsEnabled ?? true);
  const [togglingUrgentAlerts, setTogglingUrgentAlerts] = useState(false);
  const [safetyCheckingId, setSafetyCheckingId] = useState<string | null>(null);
  const [safetyCheckInState, setSafetyCheckInState] = useState<Record<string, { inAt?: string; outAt?: string }>>({});
  const [bgCheckStatus, setBgCheckStatus] = useState(user.workerProfile?.backgroundCheckStatus ?? "UNVERIFIED");
  const [requestingBgCheck, setRequestingBgCheck] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  // KYC state
  const userKycStatus = (isWorker ? user.workerProfile?.kycStatus : user.recruiterProfile?.kycStatus) ?? "UNVERIFIED";
  const [kycStatus, setKycStatus] = useState<"UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED">(userKycStatus as any);
  const [kycDocType, setKycDocType] = useState<"CITIZENSHIP" | "NATIONAL_ID" | "PAN_OR_LICENSE">(
    (isWorker ? user.workerProfile?.kycDocumentType : user.recruiterProfile?.kycDocumentType) ?? "CITIZENSHIP"
  );
  const [kycDocNumber, setKycDocNumber] = useState(
    (isWorker ? user.workerProfile?.kycDocumentNumber : user.recruiterProfile?.kycDocumentNumber) ?? ""
  );
  const [kycDocUrl, setKycDocUrl] = useState(
    (isWorker ? user.workerProfile?.kycDocumentUrl : user.recruiterProfile?.kycDocumentUrl) ?? ""
  );
  const [kycSubmitting, setKycSubmitting] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);
  const [kycSuccess, setKycSuccess] = useState<string | null>(null);

  // Phone OTP Verification state
  const [isPhoneVerified, setIsPhoneVerified] = useState(user.phoneVerified ?? false);
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState("");
  const [phoneOtpSending, setPhoneOtpSending] = useState(false);
  const [phoneOtpVerifying, setPhoneOtpVerifying] = useState(false);
  const [phoneOtpError, setPhoneOtpError] = useState<string | null>(null);
  const [phoneOtpSuccess, setPhoneOtpSuccess] = useState<string | null>(null);

  // CV Upload state (for workers)
  const [currentCvUrl, setCurrentCvUrl] = useState<string | null>(user.workerProfile?.cvUrl ?? null);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvUploading, setCvUploading] = useState(false);
  const [cvRemoving, setCvRemoving] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvSuccess, setCvSuccess] = useState<string | null>(null);
  const [settingsPhotoUrl, setSettingsPhotoUrl] = useState(profile?.profilePhotoUrl ?? "");
  const [settingsPhone, setSettingsPhone] = useState<string>(user.phone ?? "");
  const [settingsName, setSettingsName] = useState(profile?.name ?? "");
  const [settingsBio, setSettingsBio] = useState(isWorker ? (user.workerProfile?.bio ?? "") : "");
  const [settingsAddress, setSettingsAddress] = useState(profile?.address ?? "");
  const [settingsHourlyRate, setSettingsHourlyRate] = useState(
    isWorker ? (user.workerProfile?.hourlyRate?.toString() ?? "") : ""
  );
  const [settingsSkills, setSettingsSkills] = useState<string[]>(
    isWorker ? (user.workerProfile?.skills ?? []) : []
  );
  const [settingsBusinessName, setSettingsBusinessName] = useState(
    !isWorker ? (user.recruiterProfile?.businessName ?? "") : ""
  );

  // Keep local states synchronized when router.refresh() brings updated server props
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsAvailableNow(user.workerProfile?.isAvailableNow ?? false);
      setUrgentAlertsEnabled(user.workerProfile?.urgentAlertsEnabled ?? true);
      setBgCheckStatus(user.workerProfile?.backgroundCheckStatus ?? "UNVERIFIED");
      setKycStatus(
        ((isWorker ? user.workerProfile?.kycStatus : user.recruiterProfile?.kycStatus) ??
          "UNVERIFIED") as any
      );
      setIsPhoneVerified(user.phoneVerified ?? false);
      setCurrentCvUrl(user.workerProfile?.cvUrl ?? null);
      if (isWorker) {
        setSettingsSkills(user.workerProfile?.skills ?? []);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [
    isWorker,
    user.phoneVerified,
    user.workerProfile?.isAvailableNow,
    user.workerProfile?.urgentAlertsEnabled,
    user.workerProfile?.backgroundCheckStatus,
    user.workerProfile?.kycStatus,
    user.workerProfile?.cvUrl,
    user.workerProfile?.skills,
    user.recruiterProfile?.kycStatus,
  ]);
  const lastAutoRefreshAtRef = useRef(0);
  const showSettingsModalRef = useRef(showSettingsModal);
  const realtimeStatusRef = useRef<string>("CONNECTING");
  const setRealtimeStatus = useCallback((status: string) => {
    realtimeStatusRef.current = status;
  }, []);
  useEffect(() => {
    showSettingsModalRef.current = showSettingsModal;
  }, [showSettingsModal]);

  const triggerAutoRefresh = useCallback(
    (force = false) => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (showSettingsModalRef.current) return;
      const now = Date.now();
      if (!force && now - lastAutoRefreshAtRef.current < 4000) return;
      lastAutoRefreshAtRef.current = now;
      startTransition(() => {
        router.refresh();
      });
    },
    [router]
  );

  const scheduleRealtimeRefresh = useDebouncedRealtimeCallback(() => {
    triggerAutoRefresh(true);
  }, 300);

  usePostgresChanges({
    channelName: `dashboard:${user.id}`,
    enabled: Boolean(user.id),
    onStatusChange: setRealtimeStatus,
    bindings: [
      {
        event: "*",
        schema: "public",
        table: "jobs",
        onEvent: scheduleRealtimeRefresh,
      },
      {
        event: "*",
        schema: "public",
        table: "applications",
        onEvent: scheduleRealtimeRefresh,
      },
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `userId=eq.${user.id}`,
        onEvent: scheduleRealtimeRefresh,
      },
      {
        event: "UPDATE",
        schema: "public",
        table: "worker_profiles",
        filter: `userId=eq.${user.id}`,
        onEvent: scheduleRealtimeRefresh,
      },
      {
        event: "UPDATE",
        schema: "public",
        table: "recruiter_profiles",
        filter: `userId=eq.${user.id}`,
        onEvent: scheduleRealtimeRefresh,
      },
      {
        event: "UPDATE",
        schema: "public",
        table: "transactions",
        filter: `userId=eq.${user.id}`,
        onEvent: scheduleRealtimeRefresh,
      },
    ],
  });

  // Automatic refetching when tab regains focus (only when disconnected), new notifications arrive, or fallback poll
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && realtimeStatusRef.current !== "SUBSCRIBED") {
        triggerAutoRefresh();
      }
    };
    const handleFocus = () => {
      if (realtimeStatusRef.current !== "SUBSCRIBED") {
        triggerAutoRefresh();
      }
    };
    const handleNewData = () => {
      triggerAutoRefresh(true);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("kamghar:new-data", handleNewData);

    const interval = setInterval(() => {
      if (realtimeStatusRef.current !== "SUBSCRIBED") {
        triggerAutoRefresh();
      }
    }, 30000);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("kamghar:new-data", handleNewData);
      clearInterval(interval);
    };
  }, [triggerAutoRefresh]);

  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Handlers for Phone OTP Verification
  const handleSendPhoneOtp = async () => {
    if (!settingsPhone.trim()) {
      setPhoneOtpError("Please enter a valid phone number first.");
      return;
    }
    setPhoneOtpSending(true);
    setPhoneOtpError(null);
    setPhoneOtpSuccess(null);
    try {
      const res = await sendPhoneOtp(settingsPhone.trim());
      if (res.success) {
        setPhoneOtpSent(true);
        setPhoneOtpSuccess("OTP sent via SMS! Please check your phone.");
      } else {
        setPhoneOtpError(res.error || "Failed to send OTP. Please try again.");
      }
    } catch {
      setPhoneOtpError("Failed to dispatch OTP. Please check your connection.");
    } finally {
      setPhoneOtpSending(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!phoneOtpCode.trim() || phoneOtpCode.trim().length < 4) {
      setPhoneOtpError("Please enter the 6-digit OTP code received.");
      return;
    }
    setPhoneOtpVerifying(true);
    setPhoneOtpError(null);
    setPhoneOtpSuccess(null);
    try {
      const res = await verifyPhoneOtp(settingsPhone.trim(), phoneOtpCode.trim());
      if (res.success) {
        setIsPhoneVerified(true);
        setPhoneOtpSent(false);
        setPhoneOtpSuccess("Phone number successfully verified!");
        router.refresh();
      } else {
        setPhoneOtpError(res.error || "Invalid OTP code. Please try again.");
      }
    } catch {
      setPhoneOtpError("Verification error. Please retry.");
    } finally {
      setPhoneOtpVerifying(false);
    }
  };

  // Handlers for CV Upload & Removal
  const handleUploadCV = async () => {
    if (!cvFile) {
      setCvError("Please select a PDF file first.");
      return;
    }
    if (cvFile.type !== "application/pdf") {
      setCvError("Only PDF files are allowed.");
      return;
    }
    if (cvFile.size > 5 * 1024 * 1024) {
      setCvError("File size must be less than 5MB.");
      return;
    }

    setCvUploading(true);
    setCvError(null);
    setCvSuccess(null);
    try {
      const fd = new FormData();
      fd.append("cv", cvFile);
      const res = await uploadWorkerCV(fd);
      if (res.success && res.cvUrl) {
        setCurrentCvUrl(res.cvUrl);
        setCvFile(null);
        setCvSuccess("CV uploaded successfully! Clients can now review your resume.");
        router.refresh();
      } else {
        setCvError(res.error || "Upload failed. Please ensure 'cvs' bucket exists in Supabase Storage.");
      }
    } catch {
      setCvError("An error occurred during upload. Please try again.");
    } finally {
      setCvUploading(false);
    }
  };

  const handleRemoveCV = async () => {
    if (!confirm("Are you sure you want to remove your CV?")) return;
    setCvRemoving(true);
    setCvError(null);
    setCvSuccess(null);
    try {
      const res = await removeWorkerCV();
      if (res.success) {
        setCurrentCvUrl(null);
        setCvSuccess("CV removed successfully.");
        router.refresh();
      } else {
        setCvError(res.error || "Failed to remove CV.");
      }
    } catch {
      setCvError("An error occurred while removing CV.");
    } finally {
      setCvRemoving(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    router.push("/");
    router.refresh();
  };

  const openRateWorkerModal = (job: Job, app: JobApplicant) => {
    const existingReview =
      job.reviews?.find((r) => r.targetUserId === app.worker.id) ?? null;
    const workerName =
      app.worker.workerProfile?.name ||
      app.worker.email.split("@")[0] ||
      "Worker";
    setRateWorkerModalData({
      jobId: job.id,
      jobTitle: job.title,
      workerId: app.worker.id,
      workerName,
      workerPhoto: app.worker.workerProfile?.profilePhotoUrl ?? null,
      existingReview,
    });
  };

  const handleStatusChange = async (jobId: string, newStatus: string) => {
    setUpdatingJobId(jobId);
    try {
      const res = await updateJobStatus(jobId, newStatus);
      if (res.success) {
        const completedJob = postedJobs.find((j) => j.id === jobId);
        setPostedJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: newStatus as any,
                  applications:
                    newStatus === "COMPLETED" && j.applications
                      ? j.applications.map((a) =>
                          a.status === "ACCEPTED" ? { ...a, status: "COMPLETED" } : a
                        )
                      : j.applications,
                }
              : j
          )
        );
        if (newStatus === "COMPLETED" && completedJob) {
          const workedApp = completedJob.applications?.find(
            (a) => a.status === "ACCEPTED" || a.status === "COMPLETED"
          );
          if (workedApp) {
            const alreadyReviewed = completedJob.reviews?.some(
              (r) => r.targetUserId === workedApp.worker.id
            );
            if (!alreadyReviewed) {
              openRateWorkerModal(completedJob, workedApp);
            }
          }
        }
        startTransition(() => {
          router.refresh();
        });
      } else {
        alert(res.error || "Failed to update job status");
      }
    } catch {
      alert("An unexpected error occurred while updating the status.");
    } finally {
      setUpdatingJobId(null);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setIsDeletingJob(true);
    setDeleteJobError(null);
    setUpdatingJobId(jobId);

    // Optimistically remove from state
    const previousJobs = postedJobs;
    setPostedJobs((prev) => prev.filter((j) => j.id !== jobId));

    try {
      const res = await deleteJob(jobId);
      if (res.success) {
        setDeleteJobModal(null);
        startTransition(() => {
          router.refresh();
        });
      } else {
        // Rollback optimistic update
        setPostedJobs(previousJobs);
        const errMsg = res.error || "Failed to delete job";
        setDeleteJobError(errMsg);
        alert(errMsg);
      }
    } catch (err: any) {
      setPostedJobs(previousJobs);
      const msg = err instanceof Error ? err.message : "An unexpected error occurred while deleting the job.";
      setDeleteJobError(msg);
      alert(msg);
    } finally {
      setIsDeletingJob(false);
      setUpdatingJobId(null);
    }
  };

  const handleApplicationStatusChange = async (
    applicationId: string,
    status: "ACCEPTED" | "DECLINED"
  ) => {
    setUpdatingAppId(applicationId);
    try {
      const res = await updateApplicationStatus(applicationId, status);
      if (res.success) {
        router.refresh();
      } else {
        alert(res.error || "Failed to update application status");
      }
    } catch {
      alert("An unexpected error occurred while updating the application.");
    } finally {
      setUpdatingAppId(null);
    }
  };

  const handleSaveProfileSettings = async () => {
    setSettingsSaving(true);
    setSettingsError(null);
    setSettingsSuccess(null);
    try {
      const payload: Parameters<typeof updateUserProfileSettings>[0] = {
        name: settingsName.trim() || undefined,
        phone: settingsPhone,
        profilePhotoUrl: settingsPhotoUrl,
        address: settingsAddress,
        ...(isWorker
          ? {
              bio: settingsBio,
              skills: settingsSkills,
              hourlyRate: settingsHourlyRate ? parseFloat(settingsHourlyRate) : null,
            }
          : {
              businessName: settingsBusinessName,
            }),
      };
      const res = await updateUserProfileSettings(payload);
      if (res.success) {
        setSettingsSuccess("Profile updated successfully!");
        router.refresh();
      } else {
        setSettingsError(res.error || "Failed to save changes.");
      }
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);
    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password cannot be the same as your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await changeAccountPassword(currentPassword, newPassword);
      if (res.success) {
        setPasswordSuccess("Password changed successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordError(res.error || "Failed to change password.");
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleToggleAvailability = async () => {
    setTogglingAvailability(true);
    try {
      const res = await toggleWorkerAvailability();
      if (res.success && res.isAvailableNow !== undefined) {
        setIsAvailableNow(res.isAvailableNow);
        router.refresh();
      }
    } catch (err) {
      console.error("Failed to toggle availability:", err);
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycError(null);
    setKycSuccess(null);
    if (!kycDocNumber.trim()) {
      setKycError("Please provide your ID / document number.");
      return;
    }
    setKycSubmitting(true);
    try {
      const res = await submitKycVerification({
        documentType: kycDocType,
        documentNumber: kycDocNumber.trim(),
        documentUrl: kycDocUrl.trim() || null,
      });
      if (res.success) {
        setKycStatus("PENDING");
        setKycSuccess(
          "KYC submitted! Our verification team will review your document shortly."
        );
        router.refresh();
      } else {
        setKycError(res.error || "Failed to submit KYC verification.");
      }
    } catch {
      setKycError("Something went wrong during submission.");
    } finally {
      setKycSubmitting(false);
    }
  };

  const profileComplete = isWorker
    ? !!(
        user.workerProfile &&
        ((user.workerProfile.skills && user.workerProfile.skills.length > 0) ||
          user.workerProfile.bio) &&
        user.workerProfile.address
      )
    : !!(user.recruiterProfile && (user.recruiterProfile.address || user.recruiterProfile.businessName));

  const filteredJobs = postedJobs.filter((job) => {
    if (jobFilter === "OPEN") return job.status === "OPEN";
    if (jobFilter === "COMPLETED") return job.status === "COMPLETED";
    return true;
  });

  return (
    <div className="h-screen h-[100dvh] overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* ── Persistent & Collapsible Dashboard Sidebar ── */}
      <DashboardSidebar
        user={user}
        activeTab={dashboardTab}
        onTabChange={handleTabSelect}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        mobileOpen={sidebarMobileOpen}
        onCloseMobile={() => setSidebarMobileOpen(false)}
        isAvailableNow={isAvailableNow}
        togglingAvailability={togglingAvailability}
        onToggleAvailability={handleToggleAvailability}
        applicationsCount={user.applications?.length || 0}
        openJobsCount={postedJobs.filter((j) => j.status === "OPEN").length}
        onOpenVisitingCard={() => setShowVisitingCardModal(true)}
        onOpenSafetyModal={() =>
          setSafetyModalData({
            jobTitle: isWorker ? "Worker Session" : "Client Session",
            location: (profile?.address as string) || "Nepal",
          })
        }
        onOpenFeatureModal={() => {
          if (isWorker) {
            setBoostModalData({
              type: "FEATURE_PROFILE",
              itemTitle: user.workerProfile?.name || user.email.split("@")[0],
            });
          } else {
            const firstOpen = postedJobs.find((j) => j.status === "OPEN");
            if (firstOpen) {
              setBoostModalData({
                type: "BOOST_JOB",
                jobId: firstOpen.id,
                itemTitle: firstOpen.title,
              });
            } else {
              openPostJobModal();
            }
          }
        }}
        onSignOut={handleSignOut}
      />

      {/* ── Main Viewport Content ── */}
      <div className="flex-1 min-w-0 flex flex-col h-screen h-[100dvh] overflow-hidden">
        {/* ── Navbar ─────────────────────────────────────────── */}
        <header className="shrink-0 h-16 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200">
          <div className="w-full px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Mobile hamburger trigger for sidebar drawer */}
              <button
                type="button"
                onClick={() => setSidebarMobileOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Open sidebar drawer"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                  {isWorker
                    ? tx("Worker Portal", "कामदार पोर्टल")
                    : tx("Recruiter Portal", "रोजगारदाता पोर्टल")}
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
                  /
                </span>
                <h1 className="hidden sm:inline text-xs font-bold text-slate-700 dark:text-slate-200 capitalize">
                  {dashboardTab === "overview"
                    ? tx("Dashboard Overview", "अवलोकन")
                    : dashboardTab === "applications"
                    ? tx("My Applications", "मेरा आवेदनहरू")
                    : dashboardTab === "earnings"
                    ? tx("Earnings Ledger", "आम्दानी लेजर")
                    : tx("Posted Requirements", "कामका विवरणहरू")}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {isWorker ? (
                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-orange-500/20 transition-all cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">
                    {tx("Find Jobs", "काम खोज्नुहोस्")}
                  </span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openPostJobModal()}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-orange-500/20 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">
                    {tx("Post a Job", "काम पोस्ट गर्नुहोस्")}
                  </span>
                </button>
              )}

              <NotificationDropdown
                onOpenChat={(chat) => setActiveChat(chat)}
                onNewData={() => triggerAutoRefresh(true)}
              />
              <ThemeToggle />
              <LanguageToggle />

              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors cursor-pointer"
                title={tx("Sign out", "लग आउट")}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {tx("Sign out", "लग आउट")}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto w-full px-4 sm:px-8 py-6 sm:py-8 space-y-6 pb-24 sm:pb-8 scrollbar-thin">
          {/* Section Breadcrumb Bar when drilled into a specific tab */}
          {dashboardTab !== "overview" && (
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setDashboardTab("overview")}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{tx("Back to Overview", "अवलोकनमा फर्कनुहोस्")}</span>
              </button>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {dashboardTab === "applications"
                  ? `${user.applications?.length || 0} ${tx(
                      "Applications",
                      "आवेदनहरू"
                    )}`
                  : dashboardTab === "earnings"
                  ? tx("Financial Ledger", "आर्थिक लेजर")
                  : `${postedJobs.length} ${tx(
                      "Posted Requirements",
                      "कामका विवरणहरू"
                    )}`}
              </span>
            </div>
          )}
        {/* Recruiter Success Banner when newly posted */}
        <AnimatePresence>
          {showPostedBanner && !isWorker && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-4 rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-sm">
                    {broadcastCount ? "Urgent Job Broadcasted Live! ⚡" : "Job Posted Successfully! 🎉"}
                  </p>
                  <p className="text-xs text-emerald-100">
                    {broadcastCount
                      ? `Successfully broadcasted to ${broadcastCount} verified & nearby technicians within a 5 km radius!`
                      : "Your requirement is live. Skilled workers in your district can now view and apply."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPostedBanner(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* Worker Restricted Banner if attempted to access post */}
          {showRestrictedBanner && isWorker && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-4 rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-500/20 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-sm">Worker Account Notice</p>
                  <p className="text-xs text-amber-100">
                    Posting jobs is reserved for recruiter accounts. As a skilled worker, you can search and apply for open gigs below!
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRestrictedBanner(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
          {dashboardTab === "overview" && (
            <>
              {/* ── Profile incomplete banner ─────────────────── */}
          {!profileComplete && !profileBannerDismissed && (
            <motion.div variants={fadeUp}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/50">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-orange-800 dark:text-orange-300">Complete your profile</p>
                    <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5 line-clamp-2">
                      {isWorker
                        ? "Add your skills, hourly rate, and district so recruiters can discover and hire you."
                        : "Add your organization details and location to start hiring workers."}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 justify-end pt-1 sm:pt-0">
                  <button
                    onClick={() => {
                      setSettingsTab("profile");
                      setShowSettingsModal(true);
                    }}
                    className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer text-center"
                  >
                    Edit Details
                  </button>
                  <button
                    onClick={() => setProfileBannerDismissed(true)}
                    className="p-1.5 rounded-lg text-orange-400 hover:text-orange-600 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer shrink-0"
                    title="Dismiss notice"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── Welcome + Profile + Ad + Activity row ────────── */}
          <motion.div
            variants={fadeUp}
            className={
              ads.length > 0
                ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] gap-4 items-stretch"
                : "grid sm:grid-cols-3 gap-4"
            }
          >
            {/* Profile summary */}
            <div
              className={`${
                ads.length > 0 ? "order-1 xl:p-5" : "sm:col-span-2"
              } bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 flex flex-col xs:flex-row items-start gap-3.5 sm:gap-4 shadow-sm`}
            >
              {/* Avatar with photo and camera badge */}
              <div className="relative group flex-shrink-0">
                {profile?.profilePhotoUrl ? (
                  <img
                    src={profile.profilePhotoUrl}
                    alt={displayName}
                    className="w-14 h-14 rounded-2xl object-cover shadow-md border border-orange-200 dark:border-orange-800/50"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-2xl font-extrabold shadow-lg shadow-orange-500/20">
                    {displayName[0]?.toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => {
                    setSettingsTab("profile");
                    setShowSettingsModal(true);
                  }}
                  className="absolute -bottom-1 -right-1 p-1 bg-white dark:bg-slate-800 rounded-full shadow-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-all cursor-pointer"
                  title="Update photo"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="w-full flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                        {displayName}
                      </h2>
                      {isWorker && (() => {
                        const acceptedJobsCount = user.applications.filter((a) => a.status === "ACCEPTED").length;
                        const workerTier = getWorkerTier(acceptedJobsCount, user.workerProfile?.rating || 5.0);
                        return (
                          <>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${workerTier.badgeClass}`}>
                              <Award className={`w-3.5 h-3.5 ${workerTier.iconColor}`} />
                              <span>{lang === "ne" ? workerTier.labelNe : workerTier.label}</span>
                            </span>
                            {workerTier.nextTier && (
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                                Next: {workerTier.nextTier.name} ({workerTier.nextTier.jobsRemaining} {workerTier.nextTier.jobsRemaining === 1 ? "job" : "jobs"} to unlock)
                              </span>
                            )}
                          </>
                        );
                      })()}
                      {kycStatus === "VERIFIED" ? (
                        <span
                          title="KamGhar Verified - Citizenship / KYC Confirmed"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shadow-xs"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Verified</span>
                        </span>
                      ) : kycStatus === "PENDING" ? (
                        <span
                          title="KYC Document Submitted - Verification in progress by operator"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 shadow-xs"
                        >
                          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>KYC Under Review</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsTab("kyc");
                            setShowSettingsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                          <span>Get Verified</span>
                        </button>
                      )}
                      {user.role === "ADMIN" && (
                        <Link
                          href="/admin"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-orange-600 hover:bg-orange-700 text-white shadow-xs transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Admin Console</span>
                        </Link>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <p className="text-xs text-orange-600 dark:text-orange-400 font-semibold">
                        {isWorker ? "Worker / Service Provider" : "Recruiter / Client"}{" "}
                        {isWorker && user.workerProfile?.hourlyRate
                          ? `• Rs. ${user.workerProfile.hourlyRate}/hr`
                          : ""}
                        {!isWorker && user.recruiterProfile?.businessName
                          ? `• ${user.recruiterProfile.businessName}`
                          : ""}
                      </p>
                      {isWorker && (
                        <>
                          <button
                            type="button"
                            disabled={togglingAvailability}
                            onClick={handleToggleAvailability}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                              isAvailableNow
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isAvailableNow ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                              }`}
                            />
                            <span>{isAvailableNow ? "Available Now (Active)" : "Off-Duty"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={togglingUrgentAlerts}
                            onClick={async () => {
                              setTogglingUrgentAlerts(true);
                              const res = await toggleUrgentAlertsPreference();
                              if (res.success && res.urgentAlertsEnabled !== undefined) {
                                setUrgentAlertsEnabled(res.urgentAlertsEnabled);
                              }
                              setTogglingUrgentAlerts(false);
                            }}
                            title={tx("Receive alerts for Urgent (within 2 hrs) gigs", "आपतकालीन कामको अलर्ट पाउनुहोस्")}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                              urgentAlertsEnabled
                                ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/20"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            <Zap className="w-3 h-3" />
                            <span>
                              {urgentAlertsEnabled
                                ? tx("Urgent Alerts On", "आपतकालीन अलर्ट चालु")
                                : tx("Urgent Alerts Off", "आपतकालीन अलर्ट बन्द")}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setShowVisitingCardModal(true)}
                      title={tx("Digital Visiting Card & QR", "डिजिटल भिजिटिङ कार्ड तथा QR")}
                      className="p-2 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => { setSettingsTab("profile"); setShowSettingsModal(true); }}
                      title="Account Settings"
                      className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                      {location}, Nepal
                    </span>
                  )}
                  {user.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                      {user.phone}
                    </span>
                  )}
                </div>

                {isWorker && user.workerProfile?.bio && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                    {user.workerProfile.bio}
                  </p>
                )}

                {!isWorker && (
                  <div className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>
                      {user.recruiterProfile?.businessName ||
                        tx("Direct Hirer & Client", "प्रत्यक्ष रोजगारदाता / ग्राहक")}
                    </span>
                  </div>
                )}

                {isWorker && (user.workerProfile?.skills?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {user.workerProfile!.skills.slice(0, 6).map((s) => (
                      <span
                        key={s}
                        className="text-[10px] font-semibold px-2.5 py-0.5 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 rounded-full border border-orange-200 dark:border-orange-800/50"
                      >
                        {s}
                      </span>
                    ))}
                    {(user.workerProfile?.skills.length ?? 0) > 6 && (
                      <span className="text-[10px] text-slate-400 self-center">
                        +{user.workerProfile!.skills.length - 6} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sponsored Ad placed between Profile and Activity cards */}
            {ads.length > 0 && (
              <div className="order-2 md:order-3 md:col-span-2 xl:order-2 xl:col-span-1 relative xl:min-h-[235px]">
                <div className="xl:absolute xl:inset-0 h-full">
                  <SponsoredAdsSection ads={ads} variant="dashboard" fillHeight />
                </div>
              </div>
            )}

            {/* Stats card with 7-Day Activity Trend Chart */}
            <div
              className={`${
                ads.length > 0 ? "order-3 md:order-2 xl:order-3 xl:p-5" : ""
              } bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between shadow-sm`}
            >
              <div>
                {/* Header with live activity indicator badge */}
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {isWorker ? tx("Worker Stats", "कामदार तथ्याङ्क") : tx("Recruiter Activity", "नियोक्ता गतिविधि")}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/80 dark:border-emerald-800/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>{tx("Live Activity", "प्रत्यक्ष गतिविधि")}</span>
                  </span>
                </div>

                {/* 3 Metrics Summary Cards */}
                {isWorker ? (
                  <div className="grid grid-cols-3 gap-2 py-1">
                    <div className="p-2 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                        {user.applications.length}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Applied", "आवेदन")}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 leading-tight">
                        {user.applications.filter((a) => a.status === "ACCEPTED").length}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Accepted", "स्वीकृत")}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-amber-500 flex items-center justify-center gap-1 leading-tight">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{user.workerProfile?.rating ? user.workerProfile.rating.toFixed(1) : "5.0"}</span>
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Rating", "मूल्याङ्कन")}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 py-1">
                    <div className="p-2 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                        {postedJobs.length}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Posted", "पोस्ट")}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-blue-600 dark:text-blue-400 leading-tight">
                        {postedJobs.filter((j) => j.status === "OPEN").length}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Open", "खुला")}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 text-center">
                      <div className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 leading-tight">
                        {postedJobs.filter((j) => j.status === "COMPLETED").length}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx("Done", "सम्पन्न")}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ── 7-Day Activity Chart ── */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 mt-2">
                <div className="flex items-center justify-between text-[11px] mb-2.5">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-orange-500" />
                    <span>{tx("7-Day Trend", "साप्ताहिक ट्रेन्ड")}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {weeklyStatsChart.totalThisWeek} {tx("this week", "यस हप्ता")}
                  </span>
                </div>

                <div className="h-20 flex items-end justify-between gap-1.5 pt-1">
                  {weeklyStatsChart.dayBuckets.map((bucket, idx) => {
                    const heightPct = bucket.count > 0
                      ? Math.max(24, Math.round((bucket.count / weeklyStatsChart.maxCount) * 100))
                      : 8;

                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                        {/* Interactive hover tooltip */}
                        <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-bold py-0.5 px-2 rounded-lg pointer-events-none whitespace-nowrap z-20 shadow-md">
                          {bucket.count} {isWorker ? "gigs" : "posts"}
                        </div>

                        {/* Bar Track */}
                        <div className="w-full bg-slate-100 dark:bg-slate-800/70 rounded-lg h-14 flex items-end p-0.5 overflow-hidden">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-md transition-all duration-500 ${
                              bucket.isToday
                                ? "bg-gradient-to-t from-orange-600 via-orange-500 to-amber-400 shadow-xs shadow-orange-500/30"
                                : bucket.count > 0
                                ? "bg-gradient-to-t from-orange-500/90 to-amber-400/90"
                                : "bg-slate-200/70 dark:bg-slate-700/40"
                            }`}
                          />
                        </div>

                        {/* Day label */}
                        <span
                          className={`text-[9px] font-bold ${
                            bucket.isToday
                              ? "text-orange-600 dark:text-orange-400 font-black"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {bucket.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
          </>
          )}

          {/* ── WORKER VIEW: Discovery & Applications ───────── */}
          {isWorker ? (
            <div className="space-y-6">
              {dashboardTab === "overview" && (
                <>
                  {/* Find Work Banner */}
                  <motion.div variants={fadeUp}>
                    <div className="p-6 rounded-3xl bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <h3 className="text-lg font-extrabold flex items-center gap-2">
                          <Briefcase className="w-5 h-5" />
                          <span>Ready to take on new work?</span>
                        </h3>
                        <p className="text-xs text-orange-100 max-w-lg leading-relaxed">
                          Clients in Kathmandu and across Nepal are posting daily repair, trade, and freelance gigs. Browse and apply now.
                        </p>
                      </div>
                      <Link
                        href="/jobs"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-orange-600 rounded-xl text-xs font-bold shadow-md hover:bg-orange-50 transition-all whitespace-nowrap cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                        <span>Explore Open Gigs</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </motion.div>

                  {/* Feature 1: Weekly Availability Calendar */}
                  <motion.div variants={fadeUp}>
                    <AvailabilityCalendar
                      schedule={parseAvailabilitySchedule(user.workerProfile?.availabilitySchedule)}
                      editable
                      onSave={async (next) => {
                        const res = await updateWorkerAvailabilitySchedule(next);
                        if (!res.success) {
                          throw new Error(res.error || "Failed to save schedule");
                        }
                        router.refresh();
                      }}
                    />
                  </motion.div>

                  {/* Public Profile Visibility Preview (Glassmorphism Card) */}
                  <motion.div variants={fadeUp}>
                    <div className="relative overflow-hidden bg-white/68 dark:bg-slate-900/68 backdrop-blur-xl backdrop-saturate-150 rounded-3xl border border-white/85 dark:border-white/15 p-6 shadow-[0_14px_40px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_14px_40px_-14px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)] space-y-3">
                      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/90 dark:via-white/25 to-transparent" />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          <Eye className="w-4 h-4 text-orange-500" />
                          <span>How Recruiters See Your Post in the Worker Directory</span>
                        </div>
                        <Link
                          href="/workers"
                          className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                        >
                          View All Workers →
                        </Link>
                      </div>

                      <div className="p-4 rounded-2xl bg-white/60 dark:bg-slate-800/55 backdrop-blur-md border border-white/80 dark:border-white/10 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-white text-sm">{displayName}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Available for Hire
                            </span>
                            {workerBoostInfo?.isActive && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>Featured ({workerBoostInfo.shortFormatted})</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 text-orange-500" />
                            {location ? `${location}, Nepal` : "Nepal"}
                            {user.workerProfile?.hourlyRate && (
                              <>
                                <span>•</span>
                                <strong className="text-slate-700 dark:text-slate-300">
                                  Rs. {user.workerProfile.hourlyRate}/hr
                                </strong>
                              </>
                            )}
                          </p>
                          {user.workerProfile?.skills && user.workerProfile.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {user.workerProfile.skills.map((s) => (
                                <span
                                  key={s}
                                  className="text-[10px] font-semibold px-2 py-0.5 bg-orange-100/70 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 rounded-md"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <Link
                          href="/onboarding"
                          className="px-3.5 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                        >
                          Edit Listing
                        </Link>
                      </div>

                      {/* Featured Boost Spotlight Card */}
                      {workerBoostInfo?.isActive ? (
                        <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-400/40 dark:border-amber-600/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
                              <Sparkles className="w-4 h-4 animate-pulse" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-slate-900 dark:text-white">
                                  {tx("Profile Boost is Active", "प्रोफाइल बुस्ट सक्रिय छ")}
                                </span>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-white">
                                  {workerBoostInfo.shortFormatted}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {tx("Top Placement Active", "शीर्ष स्थान सक्रिय")} • {tx("Expires:", "म्याद:")} {workerBoostInfo.expiryDateFormatted}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setBoostModalData({
                                type: "FEATURE_PROFILE",
                                itemTitle: user.workerProfile?.name || user.email.split("@")[0],
                              })
                            }
                            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 transition cursor-pointer shrink-0"
                          >
                            {tx("Extend Boost", "समय थप्नुहोस्")}
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Sparkles className="w-4 h-4 text-slate-400" />
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                              {tx("Want 5x more gig requests? Boost your profile to the top.", "५ गुणा बढी काम पाउन आफ्नो प्रोफाइल बुस्ट गर्नुहोस्।")}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setBoostModalData({
                                type: "FEATURE_PROFILE",
                                itemTitle: user.workerProfile?.name || user.email.split("@")[0],
                              })
                            }
                            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition cursor-pointer shrink-0"
                          >
                            {tx("Boost Profile", "बुस्ट गर्नुहोस्")}
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </>
              )}

              {/* ── Worker Earnings & Monthly Ledger Section ── */}
              {dashboardTab === "earnings" && (
                <motion.div variants={fadeUp} id="earnings" className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-emerald-600" />
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {tx("Earnings & Financial Ledger", "आम्दानी तथा मासिक लेजर")}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {tx("Direct Worker Payouts", "१००% सीधै कामदारलाई")}
                  </span>
                </div>

                {/* Financial Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {tx("Lifetime Earnings", "कुल जीवनकाल आम्दानी")}
                    </span>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                      रू {lifetimeEarnings.toLocaleString()}
                    </div>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      {completedApps.length} {tx("completed gigs", "सम्पन्न काम")}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {tx("This Month", "चालु महिनाको आम्दानी")}
                    </span>
                    <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                      रू {thisMonthEarnings.toLocaleString()}
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {thisMonthApps.length} {tx("gigs this month", "यो महिनाको काम")}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {tx("Avg Gig Payout", "औसत काम दर")}
                    </span>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                      रू {averageGigRate.toLocaleString()}
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {tx("Per completed contract", "प्रति सम्पन्न सम्झौता")}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {tx("Primary Trade", "प्रमुख विधा")}
                    </span>
                    <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                      {categoryEarnings[0]?.[0] || user.workerProfile?.skills[0] || "General"}
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {categoryEarnings[0]
                        ? `रू ${categoryEarnings[0][1].toLocaleString()} earned`
                        : "Ready for first gig"}
                    </p>
                  </div>
                </div>

                {/* Completed Work Ledger Table */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-orange-500" />
                      <span>{tx("Completed Work Ledger & Tax Receipts", "सम्पन्न काम लेजर तथा कर बिजक")}</span>
                    </h4>
                    <span className="text-[11px] text-slate-400 font-semibold">
                      {completedApps.length} {tx("Records", "रेकर्ड")}
                    </span>
                  </div>

                  {completedApps.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      {tx(
                        "No completed gigs yet. When a recruiter marks a gig completed, your earnings ledger and official tax receipt will appear here.",
                        "हालसम्म कुनै काम सम्पन्न भएको छैन। काम सम्पन्न भएपछि तपाईंको आम्दानी लेजर र कर बिजक यहाँ देखिनेछ।"
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0">
                      <table className="w-full text-left text-xs min-w-[540px]">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold">
                            <th className="pb-2.5">{tx("Date (BS / AD)", "मिति")}</th>
                            <th className="pb-2.5">{tx("Gig Title & Category", "काम तथा विधा")}</th>
                            <th className="pb-2.5">{tx("Client & Location", "ग्राहक र स्थान")}</th>
                            <th className="pb-2.5 text-right">{tx("Amount Paid", "प्राप्त रकम")}</th>
                            <th className="pb-2.5 text-right">{tx("Action", "कार्य")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {completedApps.map((app) => {
                            const bs = getApproximateBsDate(new Date(app.createdAt));
                            const paidAmt = app.proposedRate || app.job.budget || 0;
                            const clientName =
                              app.job.recruiter?.recruiterProfile?.name ||
                              app.job.recruiter?.email?.split("@")[0] ||
                              "Verified Client";

                            return (
                              <tr key={app.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                                <td className="py-3 font-mono text-[11px] text-slate-500">
                                  <div>{bs.formattedNe}</div>
                                  <div className="text-[10px] text-slate-400">
                                    {new Date(app.createdAt).toLocaleDateString("en-NP")}
                                  </div>
                                </td>
                                <td className="py-3">
                                  <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
                                    {app.job.title}
                                  </div>
                                  <span className="text-[10px] font-semibold text-orange-600 dark:text-orange-400">
                                    {app.job.category}
                                  </span>
                                </td>
                                <td className="py-3 text-slate-600 dark:text-slate-300">
                                  <div className="font-semibold line-clamp-1">{clientName}</div>
                                  <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                                    {app.job.address}
                                  </div>
                                </td>
                                <td className="py-3 text-right font-black text-emerald-600 dark:text-emerald-400 text-sm">
                                  रू {paidAmt.toLocaleString()}
                                </td>
                                <td className="py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReceiptModalData({
                                        job: app.job,
                                        recruiter: {
                                          name:
                                            app.job.recruiter?.recruiterProfile?.name ||
                                            app.job.recruiter?.email?.split("@")[0] ||
                                            "Verified Client",
                                          businessName:
                                            app.job.recruiter?.recruiterProfile?.businessName || null,
                                          address:
                                            app.job.recruiter?.recruiterProfile?.address ||
                                            app.job.address,
                                        },
                                        worker: {
                                          name:
                                            user.workerProfile?.name ||
                                            user.email.split("@")[0],
                                          phone: user.phone,
                                          kycStatus: user.workerProfile?.kycStatus,
                                          kycDocumentType: user.workerProfile?.kycDocumentType,
                                          kycDocumentNumber: user.workerProfile?.kycDocumentNumber,
                                        },
                                        paidAmount: paidAmt,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60 hover:bg-orange-100 text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Receipt className="w-3 h-3" />
                                    <span>{tx("Receipt", "कर बिजक")}</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </motion.div>
              )}

              {/* Worker Applications Section */}
              {dashboardTab === "applications" && (
                <motion.div variants={fadeUp} id="applications" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Your Job Applications
                  </h3>
                  <Link
                    href="/jobs"
                    className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Browse more jobs</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                {user.applications.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 border-dashed p-10 text-center">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-600 dark:text-orange-400 mb-3">
                      <Briefcase className="w-6 h-6" />
                    </div>
                    <p className="text-base font-bold text-slate-900 dark:text-white">No applications yet</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto mb-5">
                      Explore open requirements matching your trade skills and send your first application.
                    </p>
                    <Link
                      href="/jobs"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Browse Open Gigs</span>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {user.applications.map((app) => {
                      const isAccepted = app.status === "ACCEPTED";
                      const recruiter = app.job.recruiter;
                      const recruiterName =
                        recruiter?.recruiterProfile?.name ||
                        recruiter?.email?.split("@")[0] ||
                        "Client";
                      const recruiterBusiness = recruiter?.recruiterProfile?.businessName;
                      const recruiterPhoto = recruiter?.recruiterProfile?.profilePhotoUrl;
                      const recruiterPhone = recruiter?.phone;
                      const recruiterEmail = recruiter?.email;

                      // Map query string
                      const hasCoords =
                        app.job.latitude !== null &&
                        app.job.latitude !== undefined &&
                        app.job.longitude !== null &&
                        app.job.longitude !== undefined &&
                        (app.job.latitude !== 0 || app.job.longitude !== 0);

                      const mapQuery = hasCoords
                        ? `${app.job.latitude},${app.job.longitude}`
                        : encodeURIComponent(`${app.job.address}, Nepal`);

                      const googleDirectionsUrl = getGoogleMapsDirectionsUrl({
                        latitude: app.job.latitude,
                        longitude: app.job.longitude,
                        address: app.job.address,
                      });

                      const isMapExpanded = expandedAppMapId === app.id;

                      if (!isAccepted) {
                        return (
                          <div
                            key={app.id}
                            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-4 shadow-xs"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {app.job.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-orange-500" />
                                {app.job.address}
                                {app.job.budget && (
                                  <>
                                    <span>•</span>
                                    <span>Rs. {app.job.budget.toLocaleString()}</span>
                                  </>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {app.status === "COMPLETED" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReceiptModalData({
                                      job: app.job,
                                      recruiter: {
                                        name: recruiterName,
                                        businessName: recruiterBusiness,
                                        address: app.job.address,
                                      },
                                      worker: {
                                        name: user.workerProfile?.name || user.email.split("@")[0],
                                        phone: user.phone,
                                        kycStatus: user.workerProfile?.kycStatus,
                                      },
                                      paidAmount: app.proposedRate || app.job.budget,
                                    });
                                  }}
                                  className="px-2 py-1 text-[11px] font-bold rounded-lg bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border border-orange-200 flex items-center gap-1 cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Receipt</span>
                                </button>
                              )}
                              <StatusBadge status={app.status} />
                            </div>
                          </div>
                        );
                      }

                      // Accepted Application: Rich Card with Map & Recruiter Communication
                      return (
                        <div
                          key={app.id}
                          className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-500/30 dark:border-emerald-500/40 p-5 space-y-4 shadow-sm"
                        >
                          {/* Top Row: Job Title, Rate & Hired Badge */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-extrabold uppercase tracking-wide">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Accepted & Hired</span>
                                </span>
                                {app.job.category && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    {app.job.category}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-extrabold text-slate-900 dark:text-white mt-1.5">
                                {app.job.title}
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                                <span>{app.job.address}, Nepal</span>
                                {app.job.budget && (
                                  <>
                                    <span>•</span>
                                    <strong className="text-emerald-600 dark:text-emerald-400">
                                      Budget: Rs. {app.job.budget.toLocaleString()}
                                    </strong>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Recruiter Communication Card */}
                          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              {recruiterPhoto ? (
                                <img
                                  src={recruiterPhoto}
                                  alt={recruiterName}
                                  className="w-11 h-11 rounded-xl object-cover border border-orange-200 dark:border-orange-800/50 shadow-xs flex-shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-white flex items-center justify-center font-bold text-base flex-shrink-0 shadow-xs">
                                  {recruiterName[0]?.toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                                    {recruiterName}
                                  </span>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                                    Client / Recruiter
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {recruiterBusiness ? `${recruiterBusiness} • ` : ""}
                                  {recruiterPhone ? recruiterPhone : recruiterEmail || "Contact via KamGhar"}
                                </p>
                              </div>
                            </div>

                            {/* Communication Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Feature 10: 1-Tap Safety Check-In ("I've Arrived" / "Job Done") */}
                              {!(safetyCheckInState[app.id]?.inAt || app.workerCheckedInAt) ? (
                                <button
                                  type="button"
                                  disabled={safetyCheckingId === app.id}
                                  onClick={async () => {
                                    setSafetyCheckingId(app.id);
                                    const res = await workerSafetyCheckIn({
                                      applicationId: app.id,
                                      action: "ARRIVED",
                                    });
                                    if (res.success && res.checkedInAt) {
                                      setSafetyCheckInState((prev) => ({
                                        ...prev,
                                        [app.id]: { ...prev[app.id], inAt: res.checkedInAt },
                                      }));
                                    }
                                    setSafetyCheckingId(null);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  <span>{tx("I've Arrived", "म आइपुगें")}</span>
                                </button>
                              ) : !(safetyCheckInState[app.id]?.outAt || app.workerCheckedOutAt) ? (
                                <button
                                  type="button"
                                  disabled={safetyCheckingId === app.id}
                                  onClick={async () => {
                                    setSafetyCheckingId(app.id);
                                    const res = await workerSafetyCheckIn({
                                      applicationId: app.id,
                                      action: "DONE",
                                    });
                                    if (res.success && res.checkedOutAt) {
                                      setSafetyCheckInState((prev) => ({
                                        ...prev,
                                        [app.id]: { ...prev[app.id], outAt: res.checkedOutAt },
                                      }));
                                    }
                                    setSafetyCheckingId(null);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{tx("Job Done / Safe", "काम सकियो / सुरक्षित")}</span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{tx("Safety Checked Out", "सुरक्षित चेक-आउट")}</span>
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setSafetyModalData({
                                    jobTitle: app.job.title,
                                    location: app.job.address,
                                    contactName: recruiterName,
                                    contactPhone: recruiterPhone || undefined,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
                              >
                                <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                                <span>{tx("Safety SOS", "सुरक्षा SOS")}</span>
                              </button>

                              {recruiterPhone ? (
                                <>
                                  <a
                                    href={`tel:${recruiterPhone}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>Call Client</span>
                                  </a>

                                  {(() => {
                                    const raw = recruiterPhone.replace(/[^0-9]/g, "");
                                    const waNum = raw.startsWith("977") ? raw : raw.length === 10 ? `977${raw}` : null;
                                    if (!waNum) return null;
                                    return (
                                      <a
                                        href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                                          `Namaste ${recruiterName}, this is ${displayName} from KamGhar regarding '${app.job.title}'. I am preparing to start work.`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                                      >
                                        <span>WhatsApp</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    );
                                  })()}
                                </>
                              ) : null}

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveLiveRoute({
                                    jobTitle: app.job.title,
                                    jobAddress: app.job.address,
                                    jobCoords: {
                                      lat: app.job.latitude || 27.7172,
                                      lng: app.job.longitude || 85.324,
                                    },
                                    worker: {
                                      id: user.id,
                                      name: displayName,
                                      phone: user.phone,
                                      photoUrl: user.workerProfile?.profilePhotoUrl,
                                      coords: user.workerProfile?.latitude && user.workerProfile?.longitude ? { lat: user.workerProfile.latitude, lng: user.workerProfile.longitude } : null,
                                        isVerified: kycStatus === "VERIFIED",
                                        rating: user.workerProfile?.rating,
                                        completedJobs: completedApps.length,
                                      },
                                    onOpenChat: () => {
                                      if (app.job.recruiter?.id) {
                                        handleOpenChat(
                                          app.job.recruiter.id,
                                          recruiterName,
                                          "RECRUITER",
                                          app.job.recruiter.recruiterProfile?.profilePhotoUrl,
                                          recruiterPhone,
                                          false,
                                          app.job.id
                                        );
                                      }
                                    },
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                              >
                                <Radio className="w-3.5 h-3.5 animate-pulse" />
                                <span>Live Route &amp; GPS</span>
                              </button>

                              <button
                                type="button"
                                disabled={chatLoadingId === app.job.recruiter?.id}
                                onClick={() => {
                                  if (app.job.recruiter?.id) {
                                    handleOpenChat(
                                      app.job.recruiter.id,
                                      recruiterName,
                                      "RECRUITER",
                                      app.job.recruiter.recruiterProfile?.profilePhotoUrl,
                                      recruiterPhone,
                                      false,
                                      app.job.id
                                    );
                                  } else {
                                    setChatModalApp(app);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                              >
                                {chatLoadingId === app.job.recruiter?.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <MessageCircle className="w-3.5 h-3.5" />
                                )}
                                <span>In-App Chat</span>
                              </button>

                              <a
                                href={googleDirectionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                                title={tx("Navigate to work site in Google Maps", "गुगल म्यापमा कार्यस्थलको बाटो हेर्नुहोस्")}
                              >
                                <Navigation className="w-3.5 h-3.5" />
                                <span>{tx("Navigate", "नेभिगेट")}</span>
                                <ExternalLink className="w-3 h-3 opacity-80" />
                              </a>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedAppMapId(isMapExpanded ? null : app.id)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                              >
                                <MapPin className="w-3.5 h-3.5 text-orange-500" />
                                <span>{isMapExpanded ? "Hide Map" : "View Exact Map"}</span>
                              </button>
                            </div>
                          </div>

                          {/* Collapsible Exact Location Map */}
                          <AnimatePresence>
                            {isMapExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.22 }}
                                className="space-y-2 overflow-hidden pt-1"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-orange-500" />
                                    <span>Exact Job Location: {app.job.address}</span>
                                  </span>
                                  <a
                                    href={googleDirectionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-orange-600 dark:text-orange-400 hover:underline"
                                  >
                                    <span>Open Turn-by-Turn in Google Maps</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <div className="w-full h-64 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700 shadow-inner">
                                  <iframe
                                    src={`https://maps.google.com/maps?q=${mapQuery}&hl=en&z=15&output=embed`}
                                    width="100%"
                                    height="100%"
                                    style={{ border: 0 }}
                                    allowFullScreen
                                    loading="lazy"
                                    referrerPolicy="no-referrer-when-downgrade"
                                    title={`Location of ${app.job.title}`}
                                  />
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
              )}
            </div>
          ) : (
            <>
              {/* ── RECRUITER VIEW: Posted Requirements Hub ─────── */}
              {(dashboardTab === "overview" || dashboardTab === "jobs") && (
                <motion.div variants={fadeUp} id="jobs" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Your Posted Requirements
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage applications, adjust status, and review active listings.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
                    {(["ALL", "OPEN", "COMPLETED"] as const).map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setJobFilter(filter)}
                        className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                          jobFilter === filter
                            ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm font-bold"
                            : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        {filter === "ALL" ? "All Jobs" : filter === "OPEN" ? "Active" : "Completed"}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => openPostJobModal()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Job</span>
                  </button>
                </div>
              </div>

              {filteredJobs.length === 0 ? (
                <div className="relative overflow-hidden bg-white/68 dark:bg-slate-900/68 backdrop-blur-xl backdrop-saturate-150 rounded-3xl border border-dashed border-orange-300/80 dark:border-orange-700/50 p-10 text-center shadow-[0_14px_40px_-14px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-600 dark:text-orange-400 mb-3">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    No {jobFilter === "OPEN" ? "active" : jobFilter === "COMPLETED" ? "completed" : ""} jobs found
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto mb-5">
                    Need work done? Post your requirement now and skilled local workers in your area will reach out.
                  </p>
                  <button
                    type="button"
                    onClick={() => openPostJobModal()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post a Job Requirement</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredJobs.map((job) => (
                    <motion.div
                      key={job.id}
                      whileHover={{ y: -2 }}
                      className="relative overflow-hidden bg-white/68 dark:bg-slate-900/68 backdrop-blur-xl backdrop-saturate-150 rounded-3xl border border-white/85 dark:border-white/15 p-5 shadow-[0_14px_40px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_14px_40px_-14px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.1)] hover:border-orange-300/90 dark:hover:border-orange-500/40 space-y-3 transition-all"
                    >
                      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/90 dark:via-white/25 to-transparent" />
                      <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-orange-400/12 dark:bg-orange-500/10 blur-2xl" />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/50">
                              {job.category}
                            </span>
                            <StatusBadge status={job.status} />
                            {job.isBoosted && (() => {
                              const jb = getRemainingBoostInfo(job.boostedUntil, lang);
                              if (!jb?.isActive) return null;
                              return (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 flex items-center gap-1">
                                  <Flame className="w-2.5 h-2.5 fill-amber-500 text-amber-500 animate-pulse" />
                                  <span>Boosted ({jb.shortFormatted})</span>
                                </span>
                              );
                            })()}
                          </div>
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {job.title}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/jobs/${job.id}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 transition"
                            title="View Public Page"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                          {job.status === "OPEN" && (() => {
                            const jBoost = getRemainingBoostInfo(job.boostedUntil, lang);
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  setBoostModalData({
                                    type: "BOOST_JOB",
                                    jobId: job.id,
                                    itemTitle: job.title,
                                  })
                                }
                                title={jBoost?.expiryDateFormatted ? `Boosted until ${jBoost.expiryDateFormatted}` : undefined}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                                  jBoost?.isActive
                                    ? "bg-amber-500 text-white shadow-xs hover:bg-amber-600"
                                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                                }`}
                              >
                                <Flame className={`w-3 h-3 ${jBoost?.isActive ? "text-white fill-current animate-pulse" : "text-amber-600"}`} />
                                <span>{jBoost?.isActive ? `${jBoost.badgeLabel} • Extend` : "Boost"}</span>
                              </button>
                            );
                          })()}
                          {job.status === "COMPLETED" && (() => {
                            const acceptedApp = job.applications?.find(
                              (a: any) => a.status === "ACCEPTED" || a.status === "COMPLETED"
                            );
                            const existingReview = acceptedApp
                              ? job.reviews?.find((r) => r.targetUserId === acceptedApp.worker.id) ?? null
                              : null;

                            return (
                              <>
                                {acceptedApp && (
                                  <button
                                    type="button"
                                    onClick={() => openRateWorkerModal(job, acceptedApp)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer border ${
                                      existingReview
                                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                                        : "bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shadow-xs"
                                    }`}
                                  >
                                    <Star className={`w-3 h-3 ${existingReview ? "fill-amber-400 text-amber-500" : "fill-white"}`} />
                                    <span>
                                      {existingReview
                                        ? `Rated ${existingReview.rating}/5`
                                        : tx("Rate Worker", "मूल्याङ्कन गर्नुहोस्")}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReceiptModalData({
                                      job,
                                      recruiter: {
                                        name: user.recruiterProfile?.name || user.email.split("@")[0],
                                        businessName: user.recruiterProfile?.businessName,
                                        address: user.recruiterProfile?.address || job.address,
                                      },
                                      worker: {
                                        name:
                                          acceptedApp?.worker?.workerProfile?.name ||
                                          acceptedApp?.worker?.email?.split("@")[0] ||
                                          "Worker",
                                        phone: acceptedApp?.worker?.phone,
                                        kycStatus: acceptedApp?.worker?.workerProfile?.kycStatus,
                                      },
                                      paidAmount: acceptedApp?.proposedRate || job.budget,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-200 transition cursor-pointer"
                                >
                                  <FileText className="w-3 h-3 text-orange-600" />
                                  <span>Receipt</span>
                                </button>
                              </>
                            );
                          })()}
                          {job.status === "OPEN" ? (
                            <button
                              disabled={updatingJobId === job.id}
                              onClick={() => handleStatusChange(job.id, "COMPLETED")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Mark Completed</span>
                            </button>
                          ) : job.status === "MATCHED" ? (
                            <>
                              <button
                                disabled={updatingJobId === job.id}
                                onClick={() => handleStatusChange(job.id, "COMPLETED")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Complete Task</span>
                              </button>
                              <button
                                disabled={updatingJobId === job.id}
                                onClick={() => handleStatusChange(job.id, "OPEN")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 transition-colors cursor-pointer"
                              >
                                <span>Re-open</span>
                              </button>
                            </>
                          ) : (
                            <button
                              disabled={updatingJobId === job.id}
                              onClick={() => handleStatusChange(job.id, "OPEN")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 transition-colors cursor-pointer"
                            >
                              <span>Re-open</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={updatingJobId === job.id}
                            onClick={() => setDeleteJobModal({ id: job.id, title: job.title })}
                            title="Delete Job"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {updatingJobId === job.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-orange-500" />
                            {job.address}
                          </span>
                          <span>•</span>
                          <span>
                            Budget:{" "}
                            <strong className="text-slate-900 dark:text-white">
                              {job.budget ? `Rs. ${job.budget.toLocaleString()}` : "Negotiable"}
                            </strong>
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(job.createdAt).toLocaleDateString("en-NP", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </div>

                        {/* Applicants Action Button / Direct Worker Search */}
                        <div>
                          {job.applications && job.applications.length > 0 ? (
                            <button
                              onClick={() => setExpandedJobId(expandedJobId === job.id ? null : job.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                expandedJobId === job.id
                                  ? "bg-orange-600 text-white shadow-sm shadow-orange-600/20"
                                  : "bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/50 border border-orange-200 dark:border-orange-800"
                              }`}
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>
                                {expandedJobId === job.id
                                  ? "Hide Applicants"
                                  : `View Applicants (${job.applications.length})`}
                              </span>
                              {expandedJobId === job.id ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <Link
                              href={`/workers?search=${encodeURIComponent(job.category)}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>0 Applicants • Find Workers →</span>
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Expandable Applicants Drawer */}
                      <AnimatePresence>
                        {expandedJobId === job.id && job.applications && job.applications.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden pt-3 border-t border-slate-200/80 dark:border-slate-800"
                          >
                            <div className="bg-slate-50/80 dark:bg-slate-950/60 rounded-xl p-4 border border-slate-200/60 dark:border-slate-800 space-y-3">
                              <div className="flex items-center justify-between">
                                <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                                  <Users className="w-4 h-4 text-orange-500" />
                                  <span>Candidates Who Applied ({job.applications.length})</span>
                                </h5>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                                  Review skills, proposed rates & contact directly
                                </span>
                              </div>

                              <div className="space-y-3">
                                {job.applications.map((app) => {
                                  const workerName =
                                    app.worker.workerProfile?.name || app.worker.email.split("@")[0];
                                  const workerAddress = app.worker.workerProfile?.address;
                                  const workerSkills = app.worker.workerProfile?.skills || [];
                                  const workerRating = app.worker.workerProfile?.rating ?? 5.0;
                                  const isUpdating = updatingAppId === app.id;

                                  return (
                                    <div
                                      key={app.id}
                                      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs"
                                    >
                                      {/* Top Row: Worker info & Status */}
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="flex items-center gap-3">
                                          {app.worker.workerProfile?.profilePhotoUrl ? (
                                            <img
                                              src={app.worker.workerProfile.profilePhotoUrl}
                                              alt={workerName}
                                              className="w-10 h-10 rounded-xl object-cover flex-shrink-0 shadow-xs border border-orange-200 dark:border-orange-800/50"
                                            />
                                          ) : (
                                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-xs">
                                              {workerName[0]?.toUpperCase()}
                                            </div>
                                          )}
                                          <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="font-bold text-sm text-slate-900 dark:text-white">
                                                {workerName}
                                              </span>
                                              {(() => {
                                                const cTier = getWorkerTier(
                                                  app.worker._count?.applications ?? 0,
                                                  workerRating || 5.0
                                                );
                                                return (
                                                  <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${cTier.badgeClass}`}>
                                                    <Award className={`w-3 h-3 ${cTier.iconColor}`} />
                                                    <span>{lang === "ne" ? cTier.labelNe : cTier.label}</span>
                                                  </span>
                                                );
                                              })()}
                                              {app.worker.phoneVerified && (
                                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60" title="Verified Phone Number">
                                                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                                                  <span>Verified</span>
                                                </span>
                                              )}
                                              <span className="flex items-center gap-0.5 text-[11px] font-semibold text-amber-500 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md">
                                                <Star className="w-3 h-3 fill-amber-400" />
                                                <span>{workerRating > 0 ? workerRating.toFixed(1) : "5.0"}</span>
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                              {workerAddress && (
                                                <span className="flex items-center gap-1">
                                                  <MapPin className="w-3 h-3 text-orange-500" />
                                                  {workerAddress}
                                                </span>
                                              )}
                                              <span>•</span>
                                              <span>
                                                Applied{" "}
                                                {new Date(app.createdAt).toLocaleDateString("en-NP", {
                                                  month: "short",
                                                  day: "numeric",
                                                })}
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                          {(app.status === "COMPLETED" ||
                                            (app.status === "ACCEPTED" && job.status === "COMPLETED")) && (() => {
                                            const existingReview =
                                              job.reviews?.find((r) => r.targetUserId === app.worker.id) ?? null;
                                            return (
                                              <button
                                                type="button"
                                                onClick={() => openRateWorkerModal(job, app)}
                                                className={`px-2 py-1 text-[11px] font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition ${
                                                  existingReview
                                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                                                    : "bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
                                                }`}
                                              >
                                                <Star className={`w-3 h-3 ${existingReview ? "fill-amber-400 text-amber-500" : "fill-white"}`} />
                                                <span>
                                                  {existingReview
                                                    ? `Rated ${existingReview.rating}/5`
                                                    : tx("Rate Worker", "मूल्याङ्कन")}
                                                </span>
                                              </button>
                                            );
                                          })()}
                                          {app.status === "COMPLETED" && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setReceiptModalData({
                                                  job,
                                                  recruiter: {
                                                    name: user.recruiterProfile?.name || user.email.split("@")[0],
                                                    businessName: user.recruiterProfile?.businessName,
                                                    address: user.recruiterProfile?.address || job.address,
                                                  },
                                                  worker: {
                                                    name: app.worker.workerProfile?.name || app.worker.email.split("@")[0],
                                                    phone: app.worker.phone,
                                                    kycStatus: app.worker.workerProfile?.kycStatus,
                                                  },
                                                  paidAmount: app.proposedRate || job.budget,
                                                });
                                              }}
                                              className="px-2 py-1 text-[11px] font-bold rounded-lg bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border border-orange-200 flex items-center gap-1 cursor-pointer"
                                            >
                                              <FileText className="w-3 h-3" />
                                              <span>Receipt</span>
                                            </button>
                                          )}
                                          <StatusBadge status={app.status} />
                                        </div>
                                      </div>

                                      {/* Middle Row: Rates & Skills */}
                                      <div className="flex flex-wrap items-center gap-2 text-xs">
                                        {app.proposedRate ? (
                                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 font-bold">
                                            Proposed Rate: Rs. {app.proposedRate.toLocaleString()}
                                          </span>
                                        ) : app.worker.workerProfile?.hourlyRate ? (
                                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                                            Standard Rate: Rs. {app.worker.workerProfile.hourlyRate}/hr
                                          </span>
                                        ) : null}

                                        {workerSkills.length > 0 && (
                                          <div className="flex flex-wrap gap-1 items-center">
                                            {workerSkills.map((skill) => (
                                              <span
                                                key={skill}
                                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                              >
                                                {skill}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>

                                      {/* Cover note / pitch message if provided */}
                                      {app.coverNote && (
                                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300">
                                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                            <MessageSquare className="w-3.5 h-3.5 text-orange-500" />
                                            <span>Applicant&apos;s Message / Pitch:</span>
                                          </div>
                                          <p className="leading-relaxed italic">&ldquo;{app.coverNote}&rdquo;</p>
                                        </div>
                                      )}

                                      {/* Candidate Audio Pitch / Voice Proposal */}
                                      {app.audioUrl && (
                                        <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/60 dark:border-orange-800/50 space-y-1.5">
                                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-600 dark:text-orange-400">
                                            <Mic className="w-3.5 h-3.5" />
                                            <span>Voice Proposal / Audio Pitch:</span>
                                          </div>
                                          <VoiceNotePlayer audioUrl={app.audioUrl} />
                                        </div>
                                      )}

                                      {/* Bottom Row: Direct Contact & Decision Actions */}
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            disabled={chatLoadingId === app.worker.id}
                                            onClick={() =>
                                              handleOpenChat(
                                                app.worker.id,
                                                workerName,
                                                "WORKER",
                                                app.worker.workerProfile?.profilePhotoUrl,
                                                app.worker.phone,
                                                app.worker.phoneVerified,
                                                job.id
                                              )
                                            }
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white transition-all cursor-pointer shadow-xs"
                                          >
                                            {chatLoadingId === app.worker.id ? (
                                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                              <MessageCircle className="w-3.5 h-3.5" />
                                            )}
                                            <span>Chat</span>
                                          </button>
                                          {app.worker.phone && (
                                            <>
                                              <a
                                                href={`tel:${app.worker.phone}`}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                                              >
                                                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                                                <span>Call {app.worker.phone}</span>
                                              </a>

                                              {(() => {
                                                const raw = app.worker.phone.replace(/[^0-9]/g, "");
                                                const waNum = raw.startsWith("977") ? raw : raw.length === 10 ? `977${raw}` : null;
                                                if (!waNum) return null;
                                                return (
                                                  <a
                                                    href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                                                      `Namaste ${workerName}, I am contacting you regarding your application for '${job.title}' on KamGhar.`
                                                    )}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#128C7E] dark:text-[#25D366] transition-colors cursor-pointer"
                                                  >
                                                    <span>WhatsApp</span>
                                                    <ExternalLink className="w-3 h-3" />
                                                  </a>
                                                );
                                              })()}
                                            </>
                                          )}
                                          {app.worker.workerProfile?.cvUrl && (
                                            <a
                                              href={app.worker.workerProfile.cvUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/50 dark:hover:bg-orange-900/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 transition-colors cursor-pointer shadow-xs"
                                            >
                                              <FileText className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                                              <span>View CV (PDF)</span>
                                            </a>
                                          )}
                                          <a
                                            href={`mailto:${app.worker.email}`}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                                          >
                                            <Mail className="w-3.5 h-3.5 text-blue-500" />
                                            <span>Email</span>
                                          </a>
                                        </div>

                                        <div className="flex items-center gap-2 self-end sm:self-auto">
                                          {app.status === "APPLIED" && (
                                            <>
                                              <button
                                                disabled={isUpdating}
                                                onClick={() => handleApplicationStatusChange(app.id, "ACCEPTED")}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-60"
                                              >
                                                {isUpdating ? (
                                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                  <Check className="w-3.5 h-3.5" />
                                                )}
                                                <span>Accept & Hire</span>
                                              </button>

                                              <button
                                                disabled={isUpdating}
                                                onClick={() => handleApplicationStatusChange(app.id, "DECLINED")}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 text-slate-600 dark:text-slate-300 transition-all cursor-pointer disabled:opacity-60"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                                <span>Decline</span>
                                              </button>
                                            </>
                                          )}

                                          {app.status === "ACCEPTED" && (
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setActiveLiveRoute({
                                                    jobTitle: job.title,
                                                    jobAddress: job.address,
                                                    jobCoords: {
                                                      lat: (job as any).latitude || 27.7172,
                                                      lng: (job as any).longitude || 85.324,
                                                    },
                                                    worker: {
                                                      id: app.worker.id,
                                                      name: workerName,
                                                       phone: app.worker.phone,
                                                       photoUrl: app.worker.workerProfile?.profilePhotoUrl,
                                                       coords:
                                                         app.worker.workerProfile?.latitude != null &&
                                                         app.worker.workerProfile?.longitude != null
                                                           ? {
                                                               lat: app.worker.workerProfile.latitude,
                                                               lng: app.worker.workerProfile.longitude,
                                                             }
                                                           : null,
                                                       isVerified: app.worker.workerProfile?.kycStatus === "VERIFIED" || app.worker.phoneVerified,
                                                      rating: app.worker.workerProfile?.rating,
                                                      completedJobs: (app.worker.workerProfile as any)?.completedJobs || 1,
                                                    },
                                                    onOpenChat: () => {
                                                      handleOpenChat(
                                                        app.worker.id,
                                                        workerName,
                                                        "WORKER",
                                                        app.worker.workerProfile?.profilePhotoUrl,
                                                        app.worker.phone,
                                                        app.worker.phoneVerified,
                                                        job.id
                                                      );
                                                    },
                                                  });
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer shadow-xs"
                                              >
                                                <Radio className="w-3.5 h-3.5 animate-pulse" />
                                                <span>Track Live Arrival</span>
                                              </button>

                                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>Hired Candidate</span>
                                              </span>
                                              <button
                                                disabled={isUpdating}
                                                onClick={() => handleApplicationStatusChange(app.id, "DECLINED")}
                                                className="text-[11px] text-slate-400 hover:text-red-500 underline ml-1 cursor-pointer"
                                              >
                                                Change to Decline
                                              </button>
                                            </div>
                                          )}

                                          {app.status === "DECLINED" && (
                                            <div className="flex items-center gap-2">
                                              <span className="text-xs font-semibold text-slate-400">
                                                Application Declined
                                              </span>
                                              <button
                                                disabled={isUpdating}
                                                onClick={() => handleApplicationStatusChange(app.id, "ACCEPTED")}
                                                className="text-[11px] text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                                              >
                                                Re-accept
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </>
      )}
    </motion.div>
      </main>

      {/* ── Direct Communication / Chat Modal ─────────────────── */}
      <AnimatePresence>
        {chatModalApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-orange-500" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Contact Recruiter
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChatModalApp(null);
                    setCopiedPhone(false);
                  }}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Recruiter details card */}
                <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60">
                  {chatModalApp.job.recruiter?.recruiterProfile?.profilePhotoUrl ? (
                    <img
                      src={chatModalApp.job.recruiter.recruiterProfile.profilePhotoUrl}
                      alt="Recruiter"
                      className="w-12 h-12 rounded-xl object-cover border border-orange-200 dark:border-orange-800/50 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-white flex items-center justify-center font-bold text-lg flex-shrink-0">
                      {(chatModalApp.job.recruiter?.recruiterProfile?.name ||
                        chatModalApp.job.recruiter?.email ||
                        "R")[0]?.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                      {chatModalApp.job.recruiter?.recruiterProfile?.name ||
                        chatModalApp.job.recruiter?.email?.split("@")[0] ||
                        "Client"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Job: {chatModalApp.job.title}
                    </p>
                    {chatModalApp.job.recruiter?.phone && (
                      <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{chatModalApp.job.recruiter.phone}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick message presets */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                    Quick Preset Messages (नेपाली / English):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        label: "म आउँदै छु / On my way",
                        text: "म कार्यस्थलमा आउँदै छु, १०-१५ मिनेटमा आइपुग्छु। (I am on my way to the site, will arrive in 10-15 minutes.)",
                      },
                      {
                        label: "भोलिको समय / Tomorrow time",
                        text: "भोलि कति बजे सम्म आइपुग्नु पर्ने हो? (What time should I arrive tomorrow?)",
                      },
                      {
                        label: "ल्यान्डमार्क / Landmark",
                        text: "कृपया कुनै मुख्य ल्यान्डमार्क वा घर/गेट नम्बर भनिदिनुहोस्। (Please share any landmark or gate number.)",
                      },
                      {
                        label: "आइपुगें / Arrived",
                        text: "म तपाईंको लोकेसनमा आइपुगें, कृपया बाहिर आउनुहोला! (I have reached the location, please come outside!)",
                      },
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setChatMessage(preset.text)}
                        title={preset.text}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/50 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer text-left"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Message input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Your Message:
                  </label>
                  <textarea
                    rows={3}
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="Type your message or coordination note..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all resize-none"
                  />
                </div>

                {/* Action buttons */}
                <div className="space-y-2 pt-1">
                  {/* WhatsApp Direct Chat */}
                  {chatModalApp.job.recruiter?.phone ? (
                    <a
                      href={`https://wa.me/${chatModalApp.job.recruiter.phone.replace(/[^0-9]/g, "").startsWith("977") ? chatModalApp.job.recruiter.phone.replace(/[^0-9]/g, "") : "977" + chatModalApp.job.recruiter.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(chatMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Chat via WhatsApp</span>
                    </a>
                  ) : null}

                  {/* Direct Phone Call */}
                  {chatModalApp.job.recruiter?.phone ? (
                    <div className="flex gap-2">
                      <a
                        href={`tel:${chatModalApp.job.recruiter.phone}`}
                        className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Call ({chatModalApp.job.recruiter.phone})</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (chatModalApp.job.recruiter?.phone) {
                            navigator.clipboard.writeText(chatModalApp.job.recruiter.phone);
                            setCopiedPhone(true);
                            setTimeout(() => setCopiedPhone(false), 2000);
                          }
                        }}
                        className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                        title="Copy phone"
                      >
                        {copiedPhone ? (
                          <Check className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>{copiedPhone ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  ) : null}

                  {/* Email */}
                  {chatModalApp.job.recruiter?.email && (
                    <a
                      href={`mailto:${chatModalApp.job.recruiter.email}?subject=${encodeURIComponent("KamGhar: " + chatModalApp.job.title)}&body=${encodeURIComponent(chatMessage)}`}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700"
                    >
                      <Mail className="w-3.5 h-3.5 text-orange-500" />
                      <span>Send Direct Email to Recruiter</span>
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Profile Settings Modal ────────────────────────────── */}
      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Account Settings</h2>
                <button
                  onClick={() => {
                    setShowSettingsModal(false);
                    setSettingsError(null);
                    setSettingsSuccess(null);
                    setPasswordError(null);
                    setPasswordSuccess(null);
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                  }}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 overflow-x-auto scrollbar-none gap-4 sm:gap-6">
                <button
                  onClick={() => setSettingsTab("profile")}
                  className={`flex items-center gap-1.5 px-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    settingsTab === "profile"
                      ? "border-orange-600 text-orange-600 dark:text-orange-400"
                      : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Profile & Contact
                </button>
                {isWorker && (
                  <button
                    onClick={() => setSettingsTab("documents")}
                    className={`flex items-center gap-1.5 px-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      settingsTab === "documents"
                        ? "border-orange-600 text-orange-600 dark:text-orange-400"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    CV & Documents
                  </button>
                )}
                <button
                  onClick={() => setSettingsTab("kyc")}
                  className={`flex items-center gap-1.5 px-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    settingsTab === "kyc"
                      ? "border-orange-600 text-orange-600 dark:text-orange-400"
                      : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Citizenship & KYC
                </button>
                <button
                  onClick={() => setSettingsTab("password")}
                  className={`flex items-center gap-1.5 px-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    settingsTab === "password"
                      ? "border-orange-600 text-orange-600 dark:text-orange-400"
                      : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Change Password
                </button>
              </div>

              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {settingsTab === "documents" && isWorker ? (
                  /* ── Documents & CV Tab ── */
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                        <span>Curriculum Vitae (CV / Resume)</span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        Upload your updated resume or CV in PDF format. Recruiters reviewing your job applications will be able to review your full background and qualifications directly.
                      </p>
                    </div>

                    {/* Current CV status */}
                    {currentCvUrl ? (
                      <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white">Active CV on Profile</p>
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">Available for recruiter inspection</p>
                            </div>
                          </div>
                          <a
                            href={currentCvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
                          >
                            <span>Preview</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 flex justify-end">
                          <button
                            type="button"
                            disabled={cvRemoving}
                            onClick={handleRemoveCV}
                            className="text-xs text-red-500 hover:text-red-700 hover:underline font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1"
                          >
                            {cvRemoving && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Remove Current CV</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-center">
                        <FileText className="w-8 h-8 text-slate-400 mx-auto mb-1.5" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No CV Uploaded Yet</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Upload a PDF CV to increase your chances of being hired.</p>
                      </div>
                    )}

                    {/* Upload new / replace CV */}
                    <div className="space-y-2 pt-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        {currentCvUrl ? "Replace with New CV (PDF)" : "Select CV Document (PDF)"}
                      </label>
                      <div className="flex flex-col sm:flex-row items-center gap-2">
                        <label className="w-full sm:flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer overflow-hidden transition-colors">
                          <Upload className="w-4 h-4 text-orange-500 flex-shrink-0" />
                          <span className="truncate">{cvFile ? cvFile.name : "Choose PDF file (max 5MB)..."}</span>
                          <input
                            type="file"
                            accept=".pdf,application/pdf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                if (file.type !== "application/pdf") {
                                  setCvError("Only PDF format is supported.");
                                  return;
                                }
                                if (file.size > 5 * 1024 * 1024) {
                                  setCvError("File size must be less than 5MB.");
                                  return;
                                }
                                setCvFile(file);
                                setCvError(null);
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={!cvFile || cvUploading}
                          onClick={handleUploadCV}
                          className="w-full sm:w-auto px-5 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                        >
                          {cvUploading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Uploading...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload CV</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {cvError && (
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3 py-2 rounded-xl">
                        {cvError}
                      </p>
                    )}
                    {cvSuccess && (
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 rounded-xl">
                        {cvSuccess}
                      </p>
                    )}
                  </div>
                ) : settingsTab === "profile" ? (
                  <>
                    {/* Photo URL */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        <Camera className="w-3.5 h-3.5 inline-block mr-1 text-orange-500" />
                        Profile Photo URL
                      </label>
                      <input
                        type="url"
                        value={settingsPhotoUrl}
                        onChange={(e) => setSettingsPhotoUrl(e.target.value)}
                        placeholder="https://example.com/your-photo.jpg"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                      />

                      <div className="flex items-center gap-3 pt-2">
                        <UploadcareImageUploader
                          onUpload={(cdnUrl) => {
                            setSettingsPhotoUrl(cdnUrl);
                            setSettingsError(null);
                          }}
                          label="Upload with Uploadcare"
                        />
                        {settingsPhotoUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsPhotoUrl("")}
                            className="text-xs text-red-500 hover:underline cursor-pointer"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>

                      {settingsPhotoUrl && (
                        <div className="mt-3 flex items-center gap-3">
                          <img
                            src={settingsPhotoUrl}
                            alt="Preview"
                            className="w-14 h-14 rounded-2xl object-cover border border-orange-200 dark:border-orange-800/50 shadow-md"
                            onError={(e) => (e.currentTarget.style.display = "none")}
                          />
                          <div className="text-[11px] text-slate-400 leading-tight">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">Photo preview</span>
                            <p>Will be shown across your dashboard and profile card</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Display Name */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={settingsName}
                        onChange={(e) => setSettingsName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          <Phone className="w-3.5 h-3.5 inline-block mr-1 text-orange-500" />
                          Phone Number
                        </label>
                        {isPhoneVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Not Verified</span>
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          value={settingsPhone}
                          onChange={(e) => {
                            setSettingsPhone(e.target.value);
                            if (e.target.value !== user.phone) {
                              setIsPhoneVerified(false);
                            }
                          }}
                          placeholder="e.g. 9841234567"
                          className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                        />
                        {!isPhoneVerified && settingsPhone.trim() && (
                          <button
                            type="button"
                            disabled={phoneOtpSending}
                            onClick={handleSendPhoneOtp}
                            className="px-3 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {phoneOtpSending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            <span>{phoneOtpSent ? "Resend OTP" : "Verify Phone"}</span>
                          </button>
                        )}
                      </div>

                      {/* OTP verification box */}
                      {phoneOtpSent && !isPhoneVerified && (
                        <div className="mt-2.5 p-3 rounded-2xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-800/60 space-y-2">
                          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Enter the 6-digit SMS verification code sent to <strong className="text-slate-900 dark:text-white">{settingsPhone}</strong>:
                          </p>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={6}
                              value={phoneOtpCode}
                              onChange={(e) => setPhoneOtpCode(e.target.value)}
                              placeholder="123456"
                              className="w-36 px-3 py-1.5 text-sm tracking-widest font-bold text-center rounded-xl border border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                            />
                            <button
                              type="button"
                              disabled={phoneOtpVerifying || phoneOtpCode.length < 4}
                              onClick={handleVerifyPhoneOtp}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                            >
                              {phoneOtpVerifying ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Confirm Code</span>
                            </button>
                          </div>
                          {phoneOtpError && (
                            <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">{phoneOtpError}</p>
                          )}
                          {phoneOtpSuccess && (
                            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{phoneOtpSuccess}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* District / Address */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        <MapPin className="w-3.5 h-3.5 inline-block mr-1 text-orange-500" />
                        District / Location
                      </label>
                      <input
                        type="text"
                        value={settingsAddress}
                        onChange={(e) => setSettingsAddress(e.target.value)}
                        placeholder="e.g. Kathmandu"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                      />
                    </div>

                    {isWorker ? (
                      <>
                        {/* Bio */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Short Bio / Introduction
                          </label>
                          <textarea
                            value={settingsBio}
                            onChange={(e) => setSettingsBio(e.target.value)}
                            rows={3}
                            placeholder="Briefly describe your experience and expertise..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all resize-none"
                          />
                        </div>
                        {/* Hourly Rate */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Hourly Rate (Rs.)
                          </label>
                          <input
                            type="number"
                            value={settingsHourlyRate}
                            onChange={(e) => setSettingsHourlyRate(e.target.value)}
                            placeholder="e.g. 500"
                            min={1}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                          />
                        </div>
                        {/* Trade Skills */}
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Skills You Offer ({settingsSkills.length} selected)
                          </label>
                          <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap gap-1.5">
                            {SKILL_CATEGORIES.flatMap((cat) => cat.skills).map((skill) => {
                              const active = settingsSkills.includes(skill);
                              return (
                                <button
                                  key={skill}
                                  type="button"
                                  onClick={() =>
                                    setSettingsSkills((prev) =>
                                      prev.includes(skill)
                                        ? prev.filter((s) => s !== skill)
                                        : [...prev, skill]
                                    )
                                  }
                                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                                    active
                                      ? "bg-orange-600 border-orange-600 text-white"
                                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400"
                                  }`}
                                >
                                  {skill}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    ) : (
                      /* Business Name for Recruiters */
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Business / Organization Name
                        </label>
                        <input
                          type="text"
                          value={settingsBusinessName}
                          onChange={(e) => setSettingsBusinessName(e.target.value)}
                          placeholder="e.g. Sharma Construction Pvt. Ltd."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                        />
                      </div>
                    )}

                    {/* Feedback Messages */}
                    {settingsError && (
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3 py-2 rounded-xl">
                        {settingsError}
                      </p>
                    )}
                    {settingsSuccess && (
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 rounded-xl">
                        {settingsSuccess}
                      </p>
                    )}

                    <button
                      onClick={handleSaveProfileSettings}
                      disabled={settingsSaving}
                      className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {settingsSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      Save Changes
                    </button>
                  </>
                ) : settingsTab === "kyc" ? (
                  /* ── Citizenship & KYC Verification Tab ── */
                  <form onSubmit={handleSubmitKyc} className="space-y-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>KamGhar Verified Credentials</span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        Verify your identity with official Nepalese government identification (Citizenship, National ID, or PAN) to receive the official <span className="font-semibold text-blue-600 dark:text-blue-400">KamGhar Verified</span> badge.
                      </p>
                    </div>

                    {/* Verification Status Banner */}
                    {kycStatus === "VERIFIED" ? (
                      <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-blue-900 dark:text-blue-200">
                            Identity Verified (KamGhar Verified)
                          </p>
                          <p className="text-[11px] text-blue-700 dark:text-blue-300">
                            Your credentials are valid. Recruiters and workers see your verified blue badge.
                          </p>
                        </div>
                      </div>
                    ) : kycStatus === "PENDING" ? (
                      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                          <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Document Under Review
                          </p>
                          <p className="text-[11px] text-amber-700 dark:text-amber-300">
                            Your identity document has been submitted and is currently being verified by KamGhar platform operators.
                          </p>
                        </div>
                      </div>
                    ) : kycStatus === "REJECTED" ? (
                      <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                          <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
                            Document Rejected
                          </p>
                          <p className="text-[11px] text-rose-700 dark:text-rose-300">
                            Your previous document submission could not be verified. Please ensure the document is clear and matches your legal name, then submit again below.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center gap-2.5">
                        <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          Your profile is currently <span className="font-bold">Unverified</span>. Submit your details below to earn your trust badge.
                        </p>
                      </div>
                    )}

                    {/* Document Type */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Document Type
                      </label>
                      <select
                        value={kycDocType}
                        onChange={(e) => setKycDocType(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all cursor-pointer"
                      >
                        <option value="CITIZENSHIP">Nepali Citizenship (नागरिकता प्रमाणपत्र)</option>
                        <option value="NATIONAL_ID">National Identity Card (राष्ट्रिय परिचयपत्र)</option>
                        <option value="PAN_OR_LICENSE">PAN Card / Driver&apos;s License</option>
                      </select>
                    </div>

                    {/* Document Number */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Document / Registration Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={kycDocNumber}
                        onChange={(e) => setKycDocNumber(e.target.value)}
                        placeholder="e.g. 27-01-78-12345 or NID number"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                      />
                    </div>

                    {/* Document Photo / Scan URL */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Document Photo / Scan (Optional image URL or Uploadcare link)
                      </label>
                      <input
                        type="url"
                        value={kycDocUrl}
                        onChange={(e) => setKycDocUrl(e.target.value)}
                        placeholder="https://example.com/document-scan.jpg"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                      />
                      <div className="mt-2">
                        <UploadcareImageUploader
                          onUpload={(cdnUrl) => setKycDocUrl(cdnUrl)}
                          label="Upload Document Scan"
                        />
                      </div>
                    </div>

                    {/* Error / Success Feedback */}
                    {kycError && (
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3 py-2 rounded-xl">
                        {kycError}
                      </p>
                    )}
                    {kycSuccess && (
                      <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 px-3 py-2 rounded-xl">
                        {kycSuccess}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={kycSubmitting}
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                    >
                      {kycSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      <span>{kycStatus === "VERIFIED" ? "Update KYC Details" : "Submit for Verification"}</span>
                    </button>

                    {/* Background Check Verification (Workers) */}
                    {isWorker && (
                      <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                              <span>{tx("Background Check Badge", "पृष्ठभूमि जाँच ब्याज")}</span>
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {tx(
                                "Police & reference check for home-entry trust (electrical, plumbing, cleaning).",
                                "घरभित्रको कामका लागि पुलिस र सन्दर्भ जाँच ब्याज।"
                              )}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                              bgCheckStatus === "VERIFIED"
                                ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800"
                                : bgCheckStatus === "PENDING"
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                                : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                            }`}
                          >
                            {bgCheckStatus}
                          </span>
                        </div>

                        {bgCheckStatus !== "VERIFIED" && (
                          <button
                            type="button"
                            disabled={requestingBgCheck || bgCheckStatus === "PENDING"}
                            onClick={async () => {
                              setRequestingBgCheck(true);
                              const res = await requestBackgroundCheck();
                              if (res.success) {
                                setBgCheckStatus("PENDING");
                              }
                              setRequestingBgCheck(false);
                            }}
                            className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                          >
                            {requestingBgCheck ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {bgCheckStatus === "PENDING"
                                ? tx("Background Check Pending Review", "जाँच प्रक्रियामा छ")
                                : tx("Request Background Check", "पृष्ठभूमि जाँच अनुरोध गर्नुहोस्")}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </form>
                ) : (
                  /* ── Password Tab ── */
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Current Password
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter your current password"
                          className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your new password"
                          className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {passwordError && (
                      <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3 py-2 rounded-xl">
                        {passwordError}
                      </p>
                    )}
                    {passwordSuccess && (
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 rounded-xl">
                        {passwordSuccess}
                      </p>
                    )}

                    <button
                      onClick={handleChangePassword}
                      disabled={passwordSaving}
                      className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {passwordSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <KeyRound className="w-4 h-4" />
                      )}
                      Update Password
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Real-Time In-App Chat Modal ─────────────────────── */}
      {activeChat && (
        <ChatModal
          isOpen={!!activeChat}
          onClose={() => setActiveChat(null)}
          conversationId={activeChat.conversationId}
          targetUserId={activeChat.targetUserId}
          jobId={activeChat.jobId}
          recipientName={activeChat.recipientName}
          recipientRole={activeChat.recipientRole}
          recipientPhoto={activeChat.recipientPhoto}
          recipientPhone={activeChat.recipientPhone}
          recipientVerified={activeChat.recipientVerified}
          currentUserId={activeChat.currentUserId || user.id}
          currentUserRole={isWorker ? "WORKER" : "RECRUITER"}
          initialMessages={activeChat.initialMessages}
        />
      )}

      {/* ── Live Route & Arrival Tracker Modal ─────────────── */}
      {activeLiveRoute && (
        <LiveRouteTrackerModal
          isOpen={!!activeLiveRoute}
          onClose={() => setActiveLiveRoute(null)}
          jobTitle={activeLiveRoute.jobTitle}
          jobAddress={activeLiveRoute.jobAddress}
          jobCoords={activeLiveRoute.jobCoords}
          worker={activeLiveRoute.worker}
          currentUserId={user.id}
          onOpenChat={activeLiveRoute.onOpenChat}
        />
      )}

      {/* ── Boost / Feature Payment Modal ─────────────────── */}
      {boostModalData && (
        <BoostPaymentModal
          isOpen={!!boostModalData}
          onClose={() => setBoostModalData(null)}
          type={boostModalData.type}
          jobId={boostModalData.jobId}
          itemTitle={boostModalData.itemTitle}
          onSuccess={() => {
            router.refresh();
          }}
        />
      )}

      {/* ── Work Completion Receipt / Invoice Modal ───────── */}
      {receiptModalData && (
        <JobCompletionReceiptModal
          isOpen={!!receiptModalData}
          onClose={() => setReceiptModalData(null)}
          job={receiptModalData.job}
          recruiter={receiptModalData.recruiter}
          worker={receiptModalData.worker}
          paidAmount={receiptModalData.paidAmount}
        />
      )}

      {/* ── Worker Rating & Review Modal ──────────────────── */}
      {rateWorkerModalData && (
        <RateWorkerModal
          isOpen={!!rateWorkerModalData}
          onClose={() => setRateWorkerModalData(null)}
          jobId={rateWorkerModalData.jobId}
          jobTitle={rateWorkerModalData.jobTitle}
          workerId={rateWorkerModalData.workerId}
          workerName={rateWorkerModalData.workerName}
          workerPhoto={rateWorkerModalData.workerPhoto}
          existingReview={rateWorkerModalData.existingReview}
          onSuccess={(savedReview) => {
            setPostedJobs((prev) =>
              prev.map((j) => {
                if (j.id !== savedReview.jobId) return j;
                const existingIdx = (j.reviews ?? []).findIndex(
                  (r) => r.targetUserId === savedReview.targetUserId
                );
                const nextReviews = [...(j.reviews ?? [])];
                if (existingIdx >= 0) {
                  nextReviews[existingIdx] = savedReview;
                } else {
                  nextReviews.push(savedReview);
                }
                return { ...j, reviews: nextReviews };
              })
            );
            startTransition(() => {
              router.refresh();
            });
          }}
        />
      )}

      {/* ── Digital Visiting Card & QR Modal (Worker & Recruiter) ───────────────── */}
      {showVisitingCardModal && (
        <WorkerVisitingCardModal
          isOpen={showVisitingCardModal}
          onClose={() => setShowVisitingCardModal(false)}
          data={
            isWorker
              ? {
                  type: "WORKER",
                  id: user.id,
                  name: displayName,
                  photo: user.workerProfile?.profilePhotoUrl,
                  phone: user.phone,
                  email: user.email,
                  address: user.workerProfile?.address,
                  primarySkill: user.workerProfile?.skills?.[0],
                  skills: user.workerProfile?.skills,
                  hourlyRate: user.workerProfile?.hourlyRate,
                  avgRating: user.workerProfile?.rating,
                  reviewCount: user.workerProfile?.reviewCount,
                  verified: user.workerProfile?.kycStatus === "VERIFIED",
                }
              : {
                  type: "RECRUITER",
                  id: user.id,
                  name: displayName,
                  businessName: user.recruiterProfile?.businessName,
                  photo: user.recruiterProfile?.profilePhotoUrl,
                  phone: user.phone,
                  email: user.email,
                  address: user.recruiterProfile?.address,
                  activeJobsCount: postedJobs.filter((j) => j.status === "OPEN").length,
                  verified: user.recruiterProfile?.kycStatus === "VERIFIED",
                }
          }
        />
      )}

      {/* ── Work Safety & Emergency SOS Modal ─────────────── */}
      {safetyModalData && (
        <SafetyToolkitModal
          isOpen={!!safetyModalData}
          onClose={() => setSafetyModalData(null)}
          jobTitle={safetyModalData.jobTitle}
          location={safetyModalData.location}
          contactName={safetyModalData.contactName}
          contactPhone={safetyModalData.contactPhone}
        />
      )}

      {/* ── Delete Job Confirmation Modal ────────────────────── */}
      <AnimatePresence>
        {deleteJobModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center gap-3 text-red-600">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/50 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {tx("Delete Job Posting", "कामको विज्ञापन मेटाउनुहोस्")}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {tx("This action cannot be undone", "यो कार्य उल्टाउन सकिँदैन")}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tx(
                  `Are you sure you want to permanently delete "${deleteJobModal.title}"? All associated worker applications will also be removed.`,
                  `के तपाईं "${deleteJobModal.title}" स्थायी रूपमा मेटाउन निश्चित हुनुहुन्छ? यससँग सम्बन्धित सबै आवेदनहरू पनि हटाइनेछ।`
                )}
              </p>

              {deleteJobError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 font-semibold">
                  {deleteJobError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isDeletingJob}
                  onClick={() => {
                    setDeleteJobModal(null);
                    setDeleteJobError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
                >
                  {tx("Cancel", "रद्द गर्नुहोस्")}
                </button>
                <button
                  type="button"
                  disabled={isDeletingJob}
                  onClick={() => handleDeleteJob(deleteJobModal.id)}
                  className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isDeletingJob && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isDeletingJob ? tx("Deleting...", "मेटाउँदै...") : tx("Delete Job", "काम मेटाउनुहोस्")}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

/* ── Helpers ─────────────────────────────────────────────── */
function QuickAction({
  icon,
  label,
  href,
  onClick,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  href?: string;
  onClick?: () => void;
  color: "orange" | "blue" | "emerald" | "purple";
}) {
  const colors = {
    orange:
      "bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800/50 hover:bg-orange-100 dark:hover:bg-orange-950/50",
    blue:
      "bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800/50 hover:bg-orange-100 dark:hover:bg-orange-950/50",
    emerald:
      "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/50",
    purple:
      "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-950/50",
  };

  const className = `flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border text-center font-semibold text-xs transition-all cursor-pointer ${colors[color]}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {icon}
        <span>{label}</span>
      </button>
    );
  }

  return (
    <Link href={href || "#"} className={className}>
      {icon}
      <span>{label}</span>
    </Link>
  );
}