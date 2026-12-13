"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  FileCheck2,
  FolderOpen,
  Users,
  Plus,
  ArrowRight,
  Trophy,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import {
  listCourses,
  listExams,
  listMaterials,
  listUsers,
  listAllExamAttempts,
} from "@/lib/firestore-service";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    courses: 0,
    exams: 0,
    materials: 0,
    users: 0,
    attempts: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      listCourses(false),
      listExams(false),
      listMaterials(false),
      listUsers(),
      listAllExamAttempts(),
    ])
      .then(([c, e, m, u, a]) => {
        setStats({
          courses: c.length,
          exams: e.length,
          materials: m.length,
          users: u.length,
          attempts: a.length,
        });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: "Khoá học",
      value: stats.courses,
      href: "/admin/courses",
      icon: BookOpen,
      color: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Đề thi",
      value: stats.exams,
      href: "/admin/exams",
      icon: FileCheck2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Học liệu số",
      value: stats.materials,
      href: "/admin/materials",
      icon: FolderOpen,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Người dùng",
      value: stats.users,
      href: "/admin/users",
      icon: Users,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Lượt làm đề",
      value: stats.attempts,
      href: "/admin/exams",
      icon: Trophy,
      color: "bg-purple-50 text-purple-600",
    },
  ];

  return (
    <AdminGuard>
      <div className="space-y-8">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Bảng điều khiển Quản trị viên
            </h1>
            <p className="text-slate-600 mt-1">
              Quản lý toàn bộ khoá học, bài giảng, đề thi, học liệu số và phân quyền người dùng.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin/courses"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo khoá học</span>
            </Link>
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo đề thi</span>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                href={c.href}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 hover:shadow-md transition-all space-y-3"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${c.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {c.label}
                  </p>
                  <p className="text-3xl font-extrabold text-slate-900 mt-0.5">
                    {loading ? "…" : c.value}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Quick Management Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/admin/courses"
            className="group bg-white rounded-3xl border border-slate-200 p-6 hover:border-indigo-300 hover:shadow-md transition-all space-y-3"
          >
            <h2 className="font-extrabold text-lg text-slate-900 group-hover:text-indigo-600 flex items-center justify-between">
              <span>Khoá học & Bài giảng</span>
              <ArrowRight className="w-5 h-5" />
            </h2>
            <p className="text-sm text-slate-600">
              Tạo khoá học thường hoặc khoá luyện đề, tải video/tài liệu lên Cloudinary, bật chế độ học ngay không cần đăng nhập.
            </p>
          </Link>

          <Link
            href="/admin/exams"
            className="group bg-white rounded-3xl border border-slate-200 p-6 hover:border-emerald-300 hover:shadow-md transition-all space-y-3"
          >
            <h2 className="font-extrabold text-lg text-slate-900 group-hover:text-emerald-600 flex items-center justify-between">
              <span>Đề thi & Ngân hàng câu hỏi</span>
              <ArrowRight className="w-5 h-5" />
            </h2>
            <p className="text-sm text-slate-600">
              Tạo đề thi ngoài hoặc gán trực tiếp vào bài học, thêm câu hỏi trắc nghiệm có ảnh minh họa và giải thích đáp án.
            </p>
          </Link>

          <Link
            href="/admin/materials"
            className="group bg-white rounded-3xl border border-slate-200 p-6 hover:border-blue-300 hover:shadow-md transition-all space-y-3"
          >
            <h2 className="font-extrabold text-lg text-slate-900 group-hover:text-blue-600 flex items-center justify-between">
              <span>Kho Học liệu số</span>
              <ArrowRight className="w-5 h-5" />
            </h2>
            <p className="text-sm text-slate-600">
              Quản lý tài liệu PDF, slide, video, đường dẫn tài nguyên và chia sẻ công khai với ảnh thumbnail SEO.
            </p>
          </Link>
        </div>
      </div>
    </AdminGuard>
  );
}
