"use client";

import React, { useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, BookOpen, Zap, Plus, Sparkles } from "lucide-react";
import { listCourses } from "@/lib/firestore-service";
import type { Course } from "@/types";
import { CourseCard } from "@/components/CourseCard";
import { SubjectFilterBar } from "@/components/SubjectFilterBar";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "course" | "exam_prep" | "guest";

function CoursesPageInner() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject") || "all";

  const { isAdmin } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<FilterTab>("all");
  const [subject, setSubject] = useState(initialSubject);

  useEffect(() => {
    listCourses(true)
      .then(setCourses)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const subjectCounts = useMemo(() => {
    const map: Record<string, number> = {};
    courses.forEach((c) => {
      const key = c.category || "Tổng hợp";
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [courses]);

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (tab === "course" && c.courseType !== "course") return false;
      if (tab === "exam_prep" && c.courseType !== "exam_prep") return false;
      if (tab === "guest" && !c.allowGuestAccess) return false;
      if (subject !== "all" && (c.category || "Tổng hợp") !== subject) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.category?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [courses, tab, subject, search]);

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "Tất cả" },
    { key: "course", label: "Khoá học bài giảng" },
    { key: "exam_prep", label: "Khoá luyện đề" },
    { key: "guest", label: "Học ngay không cần ĐN" },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 text-white p-6 sm:p-8 shadow-[0_18px_44px_-16px_rgba(79,70,229,0.4)]">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-35" />
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs font-bold">
              <BookOpen className="w-3.5 h-3.5 text-amber-200" />
              <span>Chia theo từng môn học • Video + Tài liệu + Đề kiểm tra</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              Khám phá Khoá Học & Luyện Đề
            </h1>
            <p className="text-blue-50 text-sm sm:text-base leading-relaxed">
              Chọn môn học bạn quan tâm hoặc tham gia ngay các khoá luyện đề mở tự do không cần đăng nhập.
            </p>
          </div>

          <div className="w-full lg:w-96 space-y-2.5">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm tên khoá học, môn học..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg shadow-indigo-950/15 focus:outline-none focus:ring-4 focus:ring-white/30"
              />
            </div>
            {isAdmin && (
              <Link
                href="/admin/courses"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 text-white font-bold text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo khoá học mới (Admin)</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Subject & Type Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Lọc theo môn học
          </p>
          <SubjectFilterBar
            selected={subject}
            onSelect={setSubject}
            counts={subjectCounts}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                  active
                    ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                )}
              >
                {t.key === "guest" && <Zap className="w-3.5 h-3.5" />}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-88 rounded-3xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-100 text-indigo-500 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-slate-900">
              Không tìm thấy khoá học phù hợp
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Thử chọn môn học khác hoặc đặt lại bộ lọc.
            </p>
          </div>
          {(search || tab !== "all" || subject !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setTab("all");
                setSubject("all");
              }}
              className="px-5 py-3 rounded-xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200 cursor-pointer"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      }
    >
      <CoursesPageInner />
    </Suspense>
  );
}
