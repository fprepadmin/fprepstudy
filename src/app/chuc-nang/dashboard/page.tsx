"use client";

import React from "react";
import Link from "next/link";
import { Flame, LogIn, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { StudentDashboardHome } from "@/components/StudentDashboardHome";

export default function StudentDashboardPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 shadow-soft">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
          <Flame className="w-7 h-7 fill-amber-500" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Dashboard &amp; Streak học tập
        </h1>
        <p className="text-sm text-slate-600">
          Đăng nhập bằng tài khoản Google để xem chuỗi học liên tiếp (Streak), biểu đồ nhiệt học tập và tiến độ khoá học của bạn.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 h-12 px-6 rounded-2xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700"
        >
          <LogIn className="w-4 h-4" />
          Đăng nhập Google
        </Link>
      </div>
    );
  }

  return <StudentDashboardHome />;
}
