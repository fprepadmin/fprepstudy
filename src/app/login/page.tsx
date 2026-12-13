"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  Loader2,
  AlertCircle,
  BookOpen,
  FileCheck2,
  ShieldCheck,
  Flame,
  BarChart3,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const MINI_HEATMAP = [
  0, 1, 2, 1, 3, 2, 0,
  1, 2, 3, 4, 2, 1, 2,
  0, 2, 4, 3, 2, 4, 3,
  1, 3, 2, 4, 3, 4, 4,
];

function heatColor(v: number): string {
  if (v === 0) return "bg-white/10";
  if (v === 1) return "bg-emerald-300/60";
  if (v === 2) return "bg-emerald-400/85";
  if (v === 3) return "bg-indigo-300";
  return "bg-amber-300";
}

export default function LoginPage() {
  const router = useRouter();
  const { user, isAdmin, loading, isConfigured, signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace(isAdmin ? "/admin" : "/chuc-nang/dashboard");
    }
  }, [user, isAdmin, loading, router]);

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đăng nhập Google không thành công. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[76vh] flex items-center justify-center py-4 sm:py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[2rem] border border-slate-200/80 shadow-lift overflow-hidden animate-scale-in">
        {/* Left Visual Showcase Panel */}
        <div className="lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-25" />
          <div className="pointer-events-none absolute -top-16 -right-16 w-60 h-60 rounded-full bg-indigo-500/40 blur-3xl animate-blob" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 w-60 h-60 rounded-full bg-sky-500/30 blur-3xl animate-blob" />

          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center px-4 py-2 rounded-2xl bg-white shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="FPREP STUDY"
                className="h-9 w-auto object-contain"
              />
            </div>

            <h2 className="font-display text-2xl sm:text-[28px] font-bold leading-tight">
              Mở khóa không gian học tập cá nhân hóa
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed">
              Đăng nhập 1 chạm với Google để lưu tiến độ khoá học, theo dõi biểu đồ nhiệt học tập, giữ chuỗi Streak mỗi ngày và xem báo cáo chi tiết từng môn.
            </p>
          </div>

          {/* Mini Interactive-Style Streak + Heatmap Preview Card */}
          <div className="relative z-10 rounded-2xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-sm">
                  <Flame className="w-5 h-5 text-white fill-white" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Study Streak
                  </p>
                  <p className="font-display text-lg font-bold leading-none">
                    14 ngày liên tiếp
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-400/20 text-emerald-200 text-[11px] font-bold">
                +9.2 TB
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {MINI_HEATMAP.map((lvl, idx) => (
                <span
                  key={idx}
                  className={`h-3 rounded-[4px] ${heatColor(lvl)}`}
                />
              ))}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 text-xs font-semibold text-slate-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Báo cáo tiến bộ từng môn học (xuất PDF)</span>
            </div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Kho luyện tập tăng cường lưu câu làm sai</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Đăng nhập Google bảo mật tuyệt đối</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-7">
          <div className="space-y-2">
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.16em] text-indigo-600">
              Đăng nhập / Đăng ký
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 leading-tight">
              Chào mừng bạn quay lại
            </h1>
            <p className="text-slate-500 text-sm sm:text-base">
              Sử dụng tài khoản Google của bạn — không cần tạo mật khẩu, vào học ngay sau 1 chạm.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Google Sign-in Button */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={submitting || !isConfigured}
              onClick={handleGoogleLogin}
              className="shine group w-full flex items-center justify-center gap-3.5 h-14 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-110 text-white font-bold text-base shadow-glow transition-all disabled:opacity-60 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-xs">
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                )}
              </span>
              <span>Tiếp tục với tài khoản Google</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            <p className="text-center text-xs text-slate-400">
              Tự động tạo tài khoản Học sinh hoặc nhận diện Quản trị viên theo email Google.
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Hoặc học ngay không cần đăng nhập
            </span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          {/* Guest Quick Entry Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Link
              href="/chuc-nang/luyen-de"
              className="group flex items-center sm:flex-col sm:items-start gap-3 sm:gap-2 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 hover:bg-emerald-100/70 transition-colors"
            >
              <span className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <FileCheck2 className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-emerald-900">
                  Luyện đề ngay
                </p>
                <p className="text-[11px] text-emerald-700/80">
                  Chấm điểm tức thì
                </p>
              </div>
            </Link>

            <Link
              href="/chuc-nang/khoa-hoc"
              className="group flex items-center sm:flex-col sm:items-start gap-3 sm:gap-2 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/70 hover:bg-indigo-100/70 transition-colors"
            >
              <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-indigo-900">
                  Khoá học mở
                </p>
                <p className="text-[11px] text-indigo-700/80">
                  Video &amp; tài liệu
                </p>
              </div>
            </Link>

            <Link
              href="/chuc-nang/luyen-tap-tang-cuong"
              className="group flex items-center sm:flex-col sm:items-start gap-3 sm:gap-2 p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/70 hover:bg-sky-100/70 transition-colors"
            >
              <span className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-sky-900">
                  Luyện tăng cường
                </p>
                <p className="text-[11px] text-sky-700/80">
                  Theo từng chuyên đề
                </p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
