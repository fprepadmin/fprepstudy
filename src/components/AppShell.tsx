"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BookOpen,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  Users,
  Menu,
  X,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  ChevronsLeft,
  ChevronsRight,
  AlertTriangle,
  Zap,
  FileCode,
  Flame,
  BarChart3,
  Layers,
  ClipboardCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { FprepLoader } from "@/components/FprepLoader";
import { NotificationBell } from "@/components/NotificationBell";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const PUBLIC_NAV: NavItem[] = [
  { label: "Trang chủ", href: "/", icon: Home },
  { label: "Khoá học", href: "/chuc-nang/khoa-hoc", icon: BookOpen },
  { label: "Luyện đề", href: "/chuc-nang/luyen-de", icon: FileCheck2, badge: "Free" },
  { label: "Luyện tập tăng cường", href: "/chuc-nang/luyen-tap-tang-cuong", icon: Layers },
  { label: "Học liệu số", href: "/chuc-nang/hoc-lieu", icon: FolderOpen },
];

const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard & Streak", href: "/chuc-nang/dashboard", icon: Flame },
  { label: "Khoá học của tôi", href: "/chuc-nang/khoa-hoc-cua-toi", icon: GraduationCap },
  { label: "Báo cáo học tập", href: "/chuc-nang/bao-cao", icon: BarChart3 },
  { label: "Lịch sử làm bài", href: "/chuc-nang/lich-su-lam-bai", icon: History },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Tổng quan", href: "/admin", icon: LayoutDashboard },
  { label: "Khoá học", href: "/admin/courses", icon: BookOpen },
  { label: "Đề thi", href: "/admin/exams", icon: FileCheck2 },
  { label: "Quản lý nộp bài", href: "/admin/submissions", icon: ClipboardCheck },
  { label: "Nhập đề JSON / AI", href: "/admin/exams/import", icon: FileCode, badge: "AI" },
  { label: "Kho luyện tập", href: "/admin/practice", icon: Layers },
  { label: "Học liệu số", href: "/admin/materials", icon: FolderOpen },
  { label: "Học viên", href: "/admin/users", icon: Users },
];

function Brand({ compact = false, href = "/" }: { compact?: boolean; href?: string }) {
  return (
    <Link
      href={href}
      className="fprep-brand-pill group inline-flex items-center justify-center gap-2.5 min-w-0 transition-colors"
    >
      {compact ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo-icon.png"
          alt="FPREP STUDY"
          className="fprep-brand-logo h-10 w-10 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logo.png"
          alt="FPREP STUDY"
          className="fprep-brand-logo h-10 sm:h-11 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
        />
      )}
    </Link>
  );
}

function Avatar({
  name,
  photo,
  size = 36,
}: {
  name: string;
  photo?: string;
  size?: number;
}) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={name}
        style={{ width: size, height: size }}
        className="rounded-full object-cover ring-2 ring-white shadow-soft shrink-0"
      />
    );
  }
  return (
    <span
      style={{ width: size, height: size }}
      className="rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-white font-bold text-sm flex items-center justify-center ring-2 ring-white shadow-soft shrink-0"
    >
      {(name || "U").charAt(0).toUpperCase()}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, profile, isAdmin, loading, isConfigured, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Always reset scroll position to top when navigating to a new page
  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const raf = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/exams") return pathname === "/admin/exams";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Wait for client mount before rendering full DOM tree so browser extensions
  // (e.g. injecting bis_skin_checked="1" / seoToolExtension) never cause hydration errors,
  // and logged-in users don't flash the guest shell.
  if (!mounted) {
    return <div className="min-h-screen bg-[#f7f7fb]" suppressHydrationWarning />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb]">
        <FprepLoader fullscreen />
      </div>
    );
  }

  // =========================================================================
  // 1. GUEST SHELL (100% distinct: sleek top-nav marketing & open learning UI)
  // =========================================================================
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col text-slate-900">
        {/* Guest Floating Top Navbar */}
        <header
          className={cn(
            "sticky top-0 z-30 transition-all duration-300",
            scrolled
              ? "glass border-b border-slate-200/80 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.2)]"
              : "bg-white/60 backdrop-blur-md border-b border-slate-200/40"
          )}
        >
          <div className="max-w-[1320px] mx-auto h-[72px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <Brand />

            {/* Desktop Center Nav Pills */}
            <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/60">
              {PUBLIC_NAV.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all",
                      active
                        ? "bg-white text-indigo-700 shadow-soft"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-extrabold uppercase">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Guest Actions */}
            <div className="flex items-center gap-2.5">
              <Link
                href="/chuc-nang/luyen-de"
                className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-sm hover:bg-emerald-100 transition-colors"
              >
                <Zap className="w-4 h-4 fill-emerald-500 text-emerald-500" />
                Luyện đề ngay
              </Link>
              {!loading && (
                <Link
                  href="/login"
                  className="shine inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-sm shadow-glow hover:brightness-110 transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="md:hidden p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer"
                aria-label="Mở menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Dropdown Nav for Guests */}
          {mobileOpen && (
            <div className="md:hidden border-t border-slate-200/80 bg-white px-4 py-3 space-y-1 shadow-xl animate-fade-in">
              {PUBLIC_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm",
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </header>

        {!isConfigured && (
          <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 mt-4">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-sm text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p>
                <strong>Chưa cấu hình Firebase:</strong> cập nhật{" "}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-xs">
                  .env.local
                </code>{" "}
                để bật đăng nhập Google và lưu dữ liệu.
              </p>
            </div>
          </div>
        )}

        <main
          key={pathname}
          className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 animate-page-in"
        >
          {children}
        </main>

        <footer className="border-t border-slate-200/70 bg-white/60 backdrop-blur-sm">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-500">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-icon.png"
                alt="FPREP STUDY"
                className="w-7 h-7 object-contain"
              />
              <span>© {new Date().getFullYear()} FPREP STUDY · Nền tảng Học tập & Luyện đề trực tuyến</span>
            </div>
            <div className="flex items-center gap-5">
              <Link href="/chuc-nang/khoa-hoc" className="hover:text-indigo-600">Khoá học</Link>
              <Link href="/chuc-nang/luyen-de" className="hover:text-indigo-600">Luyện đề</Link>
              <Link href="/chuc-nang/luyen-tap-tang-cuong" className="hover:text-indigo-600">Luyện tập tăng cường</Link>
              <Link href="/chuc-nang/hoc-lieu" className="hover:text-indigo-600">Học liệu số</Link>
              <Link href="/login" className="text-indigo-600 hover:underline">Đăng nhập</Link>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 2. LOGGED-IN WORKSPACE SHELL (Vertical Sidebar + Personal Dashboard UI)
  // =========================================================================
  const renderSection = (
    title: string,
    items: NavItem[],
    compact: boolean,
    onSelect?: () => void
  ) => (
    <div className="space-y-0.5">
      {compact ? (
        <div className="mx-auto my-2 h-px w-8 bg-slate-200" />
      ) : (
        <p className="px-3 pt-4 pb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
          {title}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            title={compact ? item.label : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl text-[14.5px] font-semibold transition-all duration-200",
              compact ? "justify-center h-11 w-11 mx-auto" : "px-3 h-11",
              active
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
            )}
          >
            {active && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 h-6 w-1.5 rounded-r-full bg-indigo-600 animate-scale-in" />
            )}
            <Icon
              className={cn(
                "w-[19px] h-[19px] shrink-0 transition-transform duration-200 group-hover:scale-110",
                active ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-700"
              )}
            />
            {!compact && (
              <>
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide rounded-md",
                      item.badge === "Free"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </Link>
        );
      })}
    </div>
  );

  const renderAccount = (compact: boolean, onSelect?: () => void) => (
    <div className="p-3 border-t border-slate-100">
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl p-2 hover:bg-slate-50 transition-colors",
          compact && "flex-col p-1"
        )}
      >
        <Avatar
          name={profile?.displayName || user.displayName || "U"}
          photo={profile?.photoURL || user.photoURL || undefined}
          size={38}
        />
        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900 truncate">
              {profile?.displayName || user.displayName || "Học viên"}
            </p>
            <p className="text-[11px] font-semibold flex items-center gap-1 mt-0.5">
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 text-indigo-600">
                  <ShieldCheck className="w-3 h-3" /> Quản trị viên
                </span>
              ) : (
                <span className="text-emerald-600">Học sinh</span>
              )}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            onSelect?.();
            signOut();
          }}
          title="Đăng xuất"
          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const renderNav = (compact: boolean, onSelect?: () => void) => (
    <nav className="flex-1 overflow-y-auto scrollbar-none px-3 pb-3">
      {isAdmin ? (
        renderSection("Quản trị hệ thống", ADMIN_NAV, compact, onSelect)
      ) : (
        <>
          {renderSection("Không gian học", PUBLIC_NAV, compact, onSelect)}
          {renderSection("Cá nhân", STUDENT_NAV, compact, onSelect)}
        </>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen flex text-slate-900">
      {/* Desktop Vertical Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-white/90 backdrop-blur-xl border-r border-slate-200/70 transition-[width] duration-300 ease-out",
          collapsed ? "w-[84px]" : "w-[272px]"
        )}
      >
        <div
          className={cn(
            "h-[76px] flex items-center justify-center shrink-0 border-b border-slate-100/80",
            collapsed ? "px-2" : "px-4"
          )}
        >
          <Brand compact={collapsed} href={isAdmin ? "/admin" : "/"} />
        </div>

        {renderNav(collapsed)}

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="mx-3 mb-2 flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
        >
          {collapsed ? (
            <ChevronsRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronsLeft className="w-4 h-4" />
              <span>Thu gọn</span>
            </>
          )}
        </button>

        {renderAccount(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[290px] max-w-[86vw] flex-col bg-white shadow-2xl animate-slide-in-left">
            <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Đóng menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
            {renderAccount(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[padding] duration-300 ease-out",
          collapsed ? "lg:pl-[84px]" : "lg:pl-[272px]"
        )}
      >
        <header
          className={cn(
            "sticky top-0 z-20 h-16 lg:h-[72px] flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 transition-all duration-300",
            scrolled
              ? "glass border-b border-slate-200/70 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.25)]"
              : "bg-transparent border-b border-transparent"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2.5 -ml-1 rounded-xl bg-white border border-slate-200 text-slate-700 shadow-soft cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden">
              <Brand compact />
            </div>
            {isAdmin ? (
              <Link
                href="/admin"
                className="hidden lg:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-xs font-bold text-indigo-700"
              >
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Không gian Quản trị viên (Admin)</span>
              </Link>
            ) : (
              <Link
                href="/chuc-nang/dashboard"
                className="hidden lg:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors"
              >
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>Dashboard &amp; Streak học tập</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            {isAdmin ? (
              <>
                <Link
                  href="/admin/exams/import"
                  className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700 transition-colors"
                >
                  <FileCode className="w-4 h-4" />
                  Nhập đề JSON / AI
                </Link>
                <Link
                  href="/admin/courses"
                  className="hidden md:inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-soft hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  Khoá học
                </Link>
              </>
            ) : (
              <Link
                href="/chuc-nang/luyen-de"
                className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-500 text-white font-bold text-sm shadow-[0_8px_20px_-8px_rgba(16,185,129,0.6)] hover:bg-emerald-600 transition-colors"
              >
                <Zap className="w-4 h-4 fill-white" />
                Luyện đề ngay
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden cursor-pointer"
            >
              <Avatar
                name={profile?.displayName || user.displayName || "U"}
                photo={profile?.photoURL || user.photoURL || undefined}
                size={38}
              />
            </button>
          </div>
        </header>

        <main
          key={pathname}
          className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-28 lg:pb-12 animate-page-in"
        >
          {children}
        </main>

        {/* Mobile Floating Bottom Nav (strictly role-specific) */}
        <nav className="lg:hidden fixed bottom-3 inset-x-3 z-20 glass rounded-2xl border border-slate-200/80 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.25)] px-1.5 py-1.5 flex items-center justify-around">
          {(isAdmin
            ? [
                { label: "Tổng quan", href: "/admin", icon: LayoutDashboard },
                { label: "Khoá học", href: "/admin/courses", icon: BookOpen },
                { label: "Đề thi", href: "/admin/exams", icon: FileCheck2 },
                { label: "Nhập JSON", href: "/admin/exams/import", icon: FileCode },
                { label: "Học viên", href: "/admin/users", icon: Users },
              ]
            : [
                { label: "Dashboard", href: "/chuc-nang/dashboard", icon: Flame },
                { label: "Khoá học", href: "/chuc-nang/khoa-hoc", icon: BookOpen },
                { label: "Luyện đề", href: "/chuc-nang/luyen-de", icon: FileCheck2 },
                { label: "Tăng cường", href: "/chuc-nang/luyen-tap-tang-cuong", icon: Layers },
                { label: "Báo cáo", href: "/chuc-nang/bao-cao", icon: BarChart3 },
              ]
          ).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10.5px] font-bold transition-colors",
                  active ? "text-indigo-700" : "text-slate-500"
                )}
              >
                {active && (
                  <span className="absolute inset-0 rounded-xl bg-indigo-50 animate-scale-in" />
                )}
                <Icon className="relative w-5 h-5" />
                <span className="relative truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
