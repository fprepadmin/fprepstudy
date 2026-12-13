"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, LogIn, Home } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { FprepLoader } from "@/components/FprepLoader";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <FprepLoader
        fullscreen
        message="Bạn ơi chờ xíu nhaaa ✨"
        subtext="Đang kiểm tra quyền truy cập Quản trị viên..."
      />
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4 shadow-xs">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">
          Yêu cầu đăng nhập Admin
        </h1>
        <p className="text-slate-600 text-sm">
          Vui lòng đăng nhập bằng tài khoản Google có quyền Quản trị viên để truy cập trang này.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
        >
          <LogIn className="w-4 h-4" />
          <span>Đăng nhập Google</span>
        </Link>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4 shadow-xs">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">
          Bạn không có quyền Quản trị
        </h1>
        <p className="text-slate-600 text-sm">
          Tài khoản <strong>{user.email}</strong> hiện đang ở vai trò Học sinh. Nếu bạn là chủ hệ thống, hãy thêm email này vào biến{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs">
            NEXT_PUBLIC_ADMIN_EMAILS
          </code>{" "}
          trong <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs">.env.local</code> rồi đăng nhập lại.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200"
        >
          <Home className="w-4 h-4" />
          <span>Về trang chủ</span>
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
