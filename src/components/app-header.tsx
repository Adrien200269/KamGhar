"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Menu,
  X,
  Home,
  Briefcase,
  Users,
  LayoutDashboard,
  ShieldCheck,
  BookOpen,
  LogIn,
  UserPlus,
} from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import LanguageToggle from "@/components/language-toggle";
import NotificationDropdown from "@/components/notification-dropdown";
import ChatModal from "@/components/chat-modal";
import { useLanguage } from "@/components/language-provider";
import { usePostJobModal } from "@/components/post-job-modal-provider";
import { createClient } from "@/lib/supabase/client";

export default function AppHeader({
  badgeText = "Gig Explorer",
  badgeTextNe = "गिग खोजकर्ता",
  isAdmin = false,
  isLoggedIn: initialIsLoggedIn,
  fixed = false,
}: {
  badgeText?: string;
  badgeTextNe?: string;
  isAdmin?: boolean;
  isLoggedIn?: boolean;
  fixed?: boolean;
}) {
  const { tx } = useLanguage();
  const { openPostJobModal } = usePostJobModal();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(initialIsLoggedIn ?? false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [activeChat, setActiveChat] = useState<{
    conversationId: string;
    recipientName: string;
    recipientPhoto?: string | null;
    recipientPhone?: string | null;
    recipientRole?: string;
    recipientVerified?: boolean;
  } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentUserRole, setCurrentUserRole] = useState<string | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setIsLoggedIn(!!data.user);
      if (data.user) {
        setCurrentUserId(data.user.id);
        setUserEmail(data.user.email || "");
        setCurrentUserRole(
          typeof data.user.user_metadata?.role === "string"
            ? data.user.user_metadata.role.toUpperCase()
            : undefined
        );
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session?.user);
      if (session?.user) {
        setCurrentUserId(session.user.id);
        setUserEmail(session.user.email || "");
        setCurrentUserRole(
          typeof session.user.user_metadata?.role === "string"
            ? session.user.user_metadata.role.toUpperCase()
            : undefined
        );
      } else {
        setUserEmail("");
        setCurrentUserRole(undefined);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <header
      className={`${
        fixed ? "fixed top-0 left-0 right-0 z-50" : "sticky top-0 z-40"
      } bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand Logo & Badge */}
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href={isLoggedIn ? "/dashboard" : "/"} className="flex items-center">
            <div className="dark:bg-white dark:rounded-xl dark:px-2.5 dark:py-1 transition-all duration-200">
              <Image src="/logo.png" alt="KamGhar" width={120} height={40} priority className="h-8 w-auto object-contain" />
            </div>
          </Link>
          <span className="hidden sm:inline text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60">
            {tx(badgeText, badgeTextNe)}
          </span>
        </div>

        {/* Desktop Navigation (>= sm) */}
        <div className="hidden sm:flex items-center gap-1.5 lg:gap-2.5">
          <Link
            href="/jobs"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5 text-orange-500" />
            <span>{tx("Browse Jobs", "काम खोज्नुहोस्")}</span>
          </Link>

          <Link
            href="/workers"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-orange-500" />
            <span>{tx("Find Workers", "कामदार खोज्नुहोस्")}</span>
          </Link>

          <Link
            href="/rate-guide"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span>{tx("Rate Guide", "कति पर्ला?")}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
              NPR
            </span>
          </Link>

          <button
            type="button"
            onClick={() => openPostJobModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-orange-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tx("Post a Job", "काम पोस्ट गर्नुहोस्")}</span>
          </button>

          {/* Notification Button & Dropdown (only for logged-in user) */}
          {isLoggedIn && (
            <NotificationDropdown onOpenChat={(chat) => setActiveChat(chat)} />
          )}

          <ThemeToggle />
          <LanguageToggle />

          {isAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800/60 hover:bg-orange-100 rounded-xl transition-colors"
            >
              {tx("Admin", "प्रशासक")}
            </Link>
          )}

          {isLoggedIn ? (
            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {tx("Dashboard", "ड्यासबोर्ड")}
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                {tx("Log in", "लग इन")}
              </Link>
              <Link
                href="/register"
                className="px-3 py-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800/60 hover:bg-orange-100 dark:hover:bg-orange-900/60 rounded-xl transition-colors"
              >
                {tx("Sign Up", "दर्ता हुनुहोस्")}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Header Controls (< sm) */}
        <div className="flex sm:hidden items-center gap-1.5">
          {isLoggedIn && (
            <NotificationDropdown onOpenChat={(chat) => setActiveChat(chat)} />
          )}
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle mobile menu"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu (< sm) */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl px-4 py-4 space-y-4 shadow-xl max-h-[calc(100dvh-4rem)] overflow-y-auto">
          {/* User status or Auth Buttons */}
          {isLoggedIn ? (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-orange-50/70 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {userEmail ? userEmail[0].toUpperCase() : "U"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {userEmail || "Active Account"}
                  </p>
                  <p className="text-[10px] text-orange-600 dark:text-orange-400 font-semibold">
                    Logged in
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-1.5 bg-orange-600 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                {tx("Dashboard", "ड्यासबोर्ड")}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{tx("Log in", "लग इन")}</span>
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-orange-600 text-white text-xs font-bold shadow-sm shadow-orange-600/30"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{tx("Sign Up", "दर्ता हुनुहोस्")}</span>
              </Link>
            </div>
          )}

          {/* Quick Actions List */}
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Home className="w-4 h-4 text-orange-500" />
              <span>{tx("Home", "गृहपृष्ठ")}</span>
            </Link>

            <Link
              href="/jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Briefcase className="w-4 h-4 text-orange-500" />
              <span>{tx("Browse Jobs", "काम खोज्नुहोस्")}</span>
            </Link>

            <Link
              href="/workers"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Users className="w-4 h-4 text-orange-500" />
              <span>{tx("Find Workers", "कामदार खोज्नुहोस्")}</span>
            </Link>

            <Link
              href="/rate-guide"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <BookOpen className="w-4 h-4 text-orange-500" />
              <span>{tx("Rate Guide", "कति पर्ला?")}</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openPostJobModal();
              }}
              className="flex items-center gap-2 p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-xs font-bold text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/60 text-left cursor-pointer"
            >
              <Plus className="w-4 h-4 text-orange-600" />
              <span>{tx("Post a Job", "काम पोस्ट गर्नुहोस्")}</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-orange-600 dark:text-orange-400 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-orange-600" />
                <span>{tx("Admin Console", "प्रशासक कन्सोल")}</span>
              </Link>
            )}
          </div>

          {/* Bottom language toggle row */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {tx("Language", "भाषा")}:
            </span>
            <LanguageToggle />
          </div>
        </div>
      )}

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
          currentUserRole={currentUserRole === "WORKER" ? "WORKER" : currentUserRole === "RECRUITER" ? "RECRUITER" : undefined}
        />
      )}
    </header>
  );
}
