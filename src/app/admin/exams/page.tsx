"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  FileCheck2,
  Zap,
  Eye,
  EyeOff,
  Search,
  ExternalLink,
  CalendarDays,
  Award,
  FileCode,
  BookOpen,
  Globe2,
  Layers,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { AdminGuard } from "@/components/AdminGuard";
import { ShareButton } from "@/components/ShareButton";
import {
  listExams,
  listCourses,
  updateExam,
  deleteExam,
} from "@/lib/firestore-service";
import {
  SUBJECT_NAMES,
  EXAM_PERIODS,
  getSubjectMeta,
  formatScoreNumber,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Course, Exam } from "@/types";

type ScopeTab = "all" | "standalone" | "course";

export default function AdminExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [scopeTab, setScopeTab] = useState<ScopeTab>("all");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");

  const loadData = async () => {
    setLoading(true);
    try {
      const [ex, cs] = await Promise.all([listExams(false), listCourses(false)]);
      setExams(ex);
      setCourses(cs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const courseMap = useMemo(() => {
    const map: Record<string, Course> = {};
    courses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [courses]);

  const isCourseExam = (ex: Exam) => ex.isStandalone === false || Boolean(ex.courseId);

  const counts = useMemo(() => {
    let standalone = 0;
    let inCourse = 0;
    exams.forEach((ex) => {
      if (isCourseExam(ex)) inCourse += 1;
      else standalone += 1;
    });
    return { all: exams.length, standalone, inCourse };
  }, [exams]);

  const handleToggleScope = async (exam: Exam) => {
    const currentlyInCourse = isCourseExam(exam);
    setTogglingId(exam.id);
    try {
      await updateExam(exam.id, {
        isStandalone: currentlyInCourse,
        ...(currentlyInCourse ? { courseId: "" } : {}),
      });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Cập nhật trạng thái thất bại");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (exam: Exam) => {
    if (!window.confirm(`Xóa đề thi "${exam.title}"?`)) return;
    try {
      await deleteExam(exam.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa đề thi thất bại");
    }
  };

  const filtered = useMemo(() => {
    return exams.filter((ex) => {
      const inCourse = isCourseExam(ex);
      if (scopeTab === "standalone" && inCourse) return false;
      if (scopeTab === "course" && !inCourse) return false;
      if (subjectFilter !== "all" && ex.category !== subjectFilter) return false;
      if (periodFilter !== "all" && ex.examPeriod !== periodFilter) return false;
      if (courseFilter !== "all" && ex.courseId !== courseFilter) return false;
      if (search.trim()) {
        return ex.title.toLowerCase().includes(search.toLowerCase());
      }
      return true;
    });
  }, [exams, scopeTab, subjectFilter, periodFilter, courseFilter, search]);

  return (
    <AdminGuard>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Quản lý Đề thi
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Phân tách rõ <strong>Đề thi ngoài</strong> (hiển thị tại trang Luyện đề) và <strong>Đề trong khoá học</strong> (chỉ học trong khoá).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/exams/import"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-sm hover:bg-indigo-100 transition-colors"
            >
              <FileCode className="w-4 h-4" />
              <span>Nhập đề JSON / AI</span>
            </Link>
            <Link
              href="/admin/exams/new/edit"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-sm hover:from-emerald-700 hover:to-teal-700 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo đề thi mới</span>
            </Link>
          </div>
        </div>

        {/* Management Scope Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              setScopeTab("all");
              setCourseFilter("all");
            }}
            className={cn(
              "text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3",
              scopeTab === "all"
                ? "border-indigo-600 bg-indigo-50/70 shadow-xs"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  scopeTab === "all"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600"
                )}
              >
                <Layers className="w-5 h-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  Tất cả đề thi
                </p>
                <p className="text-[11px] text-slate-500">Toàn bộ kho đề</p>
              </div>
            </div>
            <span className="text-xl font-extrabold text-indigo-700">
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScopeTab("standalone");
              setCourseFilter("all");
            }}
            className={cn(
              "text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3",
              scopeTab === "standalone"
                ? "border-emerald-600 bg-emerald-50/70 shadow-xs"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  scopeTab === "standalone"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-600"
                )}
              >
                <Globe2 className="w-5 h-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  Đề thi ngoài
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold">
                  Hiện tại trang Luyện đề
                </p>
              </div>
            </div>
            <span className="text-xl font-extrabold text-emerald-700">
              {counts.standalone}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setScopeTab("course")}
            className={cn(
              "text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3",
              scopeTab === "course"
                ? "border-violet-600 bg-violet-50/70 shadow-xs"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  scopeTab === "course"
                    ? "bg-violet-600 text-white"
                    : "bg-violet-50 text-violet-600"
                )}
              >
                <BookOpen className="w-5 h-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  Đề trong khoá học
                </p>
                <p className="text-[11px] text-violet-700 font-semibold">
                  Ẩn khỏi trang Luyện đề
                </p>
              </div>
            </div>
            <span className="text-xl font-extrabold text-violet-700">
              {counts.inCourse}
            </span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên đề thi..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">Tất cả môn học</option>
            {SUBJECT_NAMES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">Tất cả kì kiểm tra</option>
            {EXAM_PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {scopeTab !== "standalone" && courses.length > 0 && (
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:border-indigo-500 max-w-xs"
            >
              <option value="all">Tất cả khoá học</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  Khoá: {c.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Exam List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-slate-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">
              Không có đề thi nào trong mục này
            </p>
            <Link
              href="/admin/exams/new/edit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              <Plus className="w-4 h-4" />
              Tạo đề thi mới
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((exam) => {
              const shareUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/exams/${exam.id}`
                  : `/exams/${exam.id}`;
              const subjectMeta = getSubjectMeta(exam.category);
              const maxScore = exam.maxScore || 10;
              const inCourse = isCourseExam(exam);
              const parentCourse = exam.courseId
                ? courseMap[exam.courseId]
                : undefined;

              return (
                <div
                  key={exam.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Scope Badge */}
                      {inCourse ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-violet-100 text-violet-800 border border-violet-200">
                          <BookOpen className="w-3 h-3" />
                          {parentCourse
                            ? `Khoá: ${parentCourse.title}`
                            : "Đề trong khoá học"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <Globe2 className="w-3 h-3" />
                          Hiện ở Luyện đề
                        </span>
                      )}

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${subjectMeta.badgeClass}`}
                      >
                        {exam.category || "Tổng hợp"}
                      </span>
                      {exam.examPeriod && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70">
                          <CalendarDays className="w-3 h-3" />
                          {exam.examPeriod}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        <Award className="w-3 h-3" />
                        Thang {formatScoreNumber(maxScore)}đ (
                        {exam.scoringMode === "custom"
                          ? "Điểm từng câu"
                          : "Chia đều"}
                        )
                      </span>
                      {exam.allowGuestAccess && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">
                          <Zap className="w-3 h-3" />
                          Làm ngay
                        </span>
                      )}
                      <span
                        className={
                          exam.isPublished
                            ? "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700"
                            : "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600"
                        }
                      >
                        {exam.isPublished ? (
                          <>
                            <Eye className="w-3 h-3" /> Công khai
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> Bản nháp
                          </>
                        )}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-slate-900 truncate">
                      {exam.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {exam.questionCount || exam.questions?.length || 0} câu
                      hỏi • {exam.durationMinutes} phút • Đạt từ{" "}
                      {formatScoreNumber(
                        (maxScore * (exam.passScore || 50)) / 100
                      )}
                      /{formatScoreNumber(maxScore)}đ ({exam.passScore || 50}%)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={togglingId === exam.id}
                      onClick={() => handleToggleScope(exam)}
                      title={
                        inCourse
                          ? "Chuyển thành Đề thi ngoài để hiện ở trang Luyện đề"
                          : "Ẩn khỏi trang Luyện đề (chỉ dùng trong khoá học)"
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border transition-colors cursor-pointer disabled:opacity-50",
                        inCourse
                          ? "bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          : "bg-white border-violet-200 text-violet-700 hover:bg-violet-50"
                      )}
                    >
                      {togglingId === exam.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : inCourse ? (
                        <Globe2 className="w-3.5 h-3.5" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {inCourse ? "Đưa ra Luyện đề" : "Ẩn khỏi Luyện đề"}
                      </span>
                    </button>

                    <Link
                      href={`/exams/${exam.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs hover:bg-emerald-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Mở đề</span>
                    </Link>
                    <ShareButton title={exam.title} url={shareUrl} size="sm" />
                    <Link
                      href={`/admin/exams/${exam.id}/edit`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Sửa &amp; Set điểm</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(exam)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
