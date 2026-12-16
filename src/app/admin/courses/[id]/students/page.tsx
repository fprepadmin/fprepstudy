"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Users,
  CheckCircle2,
  BookOpen,
  Search,
  Download,
  RefreshCw,
  ListVideo,
  Clock,
  GraduationCap,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { FprepLoader } from "@/components/FprepLoader";
import {
  getCourseById,
  updateCourse,
  listCourseEnrollments,
  listLessonsByCourse,
  listUsers,
} from "@/lib/firestore-service";
import { formatDateTime, cn } from "@/lib/utils";
import type { Course, Enrollment, Lesson, UserProfile } from "@/types";

type ProgressFilter = "all" | "completed" | "in_progress" | "not_started";

export default function AdminCourseStudentsPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ProgressFilter>("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, enr, l, u] = await Promise.all([
        getCourseById(courseId),
        listCourseEnrollments(courseId),
        listLessonsByCourse(courseId),
        listUsers(),
      ]);
      setCourse(c);
      setEnrollments(enr);
      setLessons(l);
      setUsers(u);

      // Auto-sync course.enrolledCount if actual enrollments differ
      if (c && (c.enrolledCount || 0) !== enr.length) {
        try {
          await updateCourse(c.id, { enrolledCount: enr.length });
          setCourse({ ...c, enrolledCount: enr.length });
        } catch {
          // Ignore if update restricted
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const userMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    users.forEach((u) => map.set(u.uid, u));
    return map;
  }, [users]);

  const lessonMap = useMemo(() => {
    const map = new Map<string, Lesson>();
    lessons.forEach((l) => map.set(l.id, l));
    return map;
  }, [lessons]);

  const enriched = useMemo(() => {
    const totalLessons = lessons.length;
    return enrollments.map((enr) => {
      const u = userMap.get(enr.userId);
      const completedCount = (enr.completedLessonIds || []).length;
      const pct =
        totalLessons > 0
          ? Math.min(100, Math.round((completedCount / totalLessons) * 100))
          : enr.progressPercent || 0;
      const lastLesson = enr.lastLessonId
        ? lessonMap.get(enr.lastLessonId)
        : undefined;
      return {
        enrollment: enr,
        displayName: u?.displayName || `Học viên (${enr.userId.slice(0, 6)})`,
        email: u?.email || "",
        photoURL: u?.photoURL || "",
        completedCount,
        totalLessons,
        pct,
        lastLessonTitle: lastLesson?.title || "",
      };
    });
  }, [enrollments, lessons.length, userMap, lessonMap]);

  const filtered = useMemo(() => {
    return enriched.filter((item) => {
      if (filter === "completed" && item.pct < 100) return false;
      if (filter === "in_progress" && (item.pct <= 0 || item.pct >= 100))
        return false;
      if (filter === "not_started" && item.pct > 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.displayName.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enriched, filter, search]);

  const stats = useMemo(() => {
    const total = enriched.length;
    const completed = enriched.filter((x) => x.pct >= 100).length;
    const avgPct =
      total > 0
        ? Math.round(enriched.reduce((s, x) => s + x.pct, 0) / total)
        : 0;
    return { total, completed, avgPct };
  }, [enriched]);

  const handleSyncCount = async () => {
    if (!course) return;
    setSyncing(true);
    try {
      await updateCourse(course.id, { enrolledCount: enrollments.length });
      setCourse({ ...course, enrolledCount: enrollments.length });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Đồng bộ thất bại");
    } finally {
      setSyncing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Học viên",
      "Email",
      "Ngày đăng ký",
      "Bài đã hoàn thành",
      "Tổng bài học",
      "Tiến độ (%)",
      "Bài học gần nhất",
    ];
    const rows = filtered.map((r) => [
      `"${r.displayName.replace(/"/g, '""')}"`,
      `"${r.email.replace(/"/g, '""')}"`,
      `"${formatDateTime(r.enrollment.enrolledAt)}"`,
      r.completedCount,
      r.totalLessons,
      r.pct,
      `"${r.lastLessonTitle.replace(/"/g, '""')}"`,
    ]);
    const csv =
      "\uFEFF" + [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoc-vien-${courseId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại danh sách khoá học</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/courses/${courseId}/lessons`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100"
            >
              <ListVideo className="w-4 h-4" />
              <span>Bài học ({lessons.length})</span>
            </Link>
            <Link
              href={`/admin/courses/${courseId}/codes`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs sm:text-sm hover:bg-amber-100"
            >
              <span>Mã kích hoạt</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <FprepLoader subtext="Đang tải danh sách học viên đăng ký khoá học..." />
        ) : !course ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">Không tìm thấy khoá học</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                  <Users className="w-3.5 h-3.5" />
                  Theo dõi học viên đăng ký
                </span>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 truncate">
                  {course.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  {course.category} • {lessons.length} bài học • Số học viên trên thẻ:{" "}
                  <strong className="text-slate-800">{course.enrolledCount || 0}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncCount}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={cn("w-4 h-4", syncing && "animate-spin")} />
                  <span>Đồng bộ số học viên ({enrollments.length})</span>
                </button>
                <button
                  type="button"
                  disabled={filtered.length === 0}
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất CSV</span>
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Tổng học viên đăng ký
                </p>
                <p className="text-3xl font-extrabold text-indigo-600 mt-1 tabular-nums">
                  {stats.total}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Hoàn thành 100%
                </p>
                <p className="text-3xl font-extrabold text-emerald-600 mt-1 tabular-nums">
                  {stats.completed}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Tiến độ trung bình
                </p>
                <p className="text-3xl font-extrabold text-amber-600 mt-1 tabular-nums">
                  {stats.avgPct}%
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc email học viên..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: `Tất cả (${enriched.length})` },
                  {
                    key: "completed",
                    label: `Hoàn thành (${stats.completed})`,
                  },
                  {
                    key: "in_progress",
                    label: `Đang học (${
                      enriched.filter((x) => x.pct > 0 && x.pct < 100).length
                    })`,
                  },
                  {
                    key: "not_started",
                    label: `Chưa học (${
                      enriched.filter((x) => x.pct === 0).length
                    })`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key as ProgressFilter)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors",
                      filter === tab.key
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Students List */}
            {filtered.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-2">
                <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">
                  {enrollments.length === 0
                    ? "Chưa có học viên nào đăng ký khoá học này"
                    : "Không tìm thấy học viên phù hợp"}
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="divide-y divide-slate-100">
                  {filtered.map((item) => (
                    <div
                      key={item.enrollment.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.photoURL ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.photoURL}
                            alt={item.displayName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center shrink-0">
                            {item.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-900 truncate">
                              {item.displayName}
                            </p>
                            {item.pct >= 100 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                                <CheckCircle2 className="w-3 h-3" />
                                Hoàn thành
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {item.email || `UID: ${item.enrollment.userId}`}
                          </p>
                          <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Đăng ký: {formatDateTime(item.enrollment.enrolledAt)}
                            </span>
                            {item.lastLessonTitle && (
                              <span className="truncate max-w-xs text-indigo-600 font-semibold">
                                • Gần nhất: {item.lastLessonTitle}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 lg:w-72">
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-600">
                              {item.completedCount}/{item.totalLessons} bài
                            </span>
                            <span className="text-indigo-700 tabular-nums">
                              {item.pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                item.pct >= 100
                                  ? "bg-emerald-500"
                                  : "bg-indigo-600"
                              )}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminGuard>
  );
}
