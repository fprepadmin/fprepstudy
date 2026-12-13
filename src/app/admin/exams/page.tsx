"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import Link from "next/link";
import { AdminGuard } from "@/components/AdminGuard";
import { ShareButton } from "@/components/ShareButton";
import { listExams, deleteExam } from "@/lib/firestore-service";
import {
  SUBJECT_NAMES,
  EXAM_PERIODS,
  getSubjectMeta,
  formatScoreNumber,
} from "@/lib/constants";
import type { Exam } from "@/types";

export default function AdminExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");

  const loadData = async () => {
    setLoading(true);
    try {
      const ex = await listExams(false);
      setExams(ex);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (exam: Exam) => {
    if (!window.confirm(`Xóa đề thi "${exam.title}"?`)) return;
    try {
      await deleteExam(exam.id);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa đề thi thất bại");
    }
  };

  const filtered = exams.filter((ex) => {
    if (subjectFilter !== "all" && ex.category !== subjectFilter) return false;
    if (periodFilter !== "all" && ex.examPeriod !== periodFilter) return false;
    if (search.trim()) {
      return ex.title.toLowerCase().includes(search.toLowerCase());
    }
    return true;
  });

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Quản lý Đề thi
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Phân loại theo môn học, gán kì kiểm tra và thiết lập điểm chi tiết riêng cho từng câu hỏi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/exams/import"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-sm hover:bg-indigo-100 transition-colors"
            >
              <FileCode className="w-5 h-5" />
              <span>Nhập đề JSON / AI</span>
            </Link>
            <Link
              href="/admin/exams/new/edit"
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-sm hover:from-emerald-700 hover:to-teal-700 shadow-sm"
            >
              <Plus className="w-5 h-5" />
              <span>Tạo đề thi mới</span>
            </Link>
          </div>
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
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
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
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">Tất cả kì kiểm tra</option>
            {EXAM_PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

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
            <p className="font-bold text-slate-700">Chưa có đề thi nào</p>
            <Link
              href="/admin/exams/new/edit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              <Plus className="w-4 h-4" />
              Tạo đề thi đầu tiên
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
              return (
                <div
                  key={exam.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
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
                      {exam.isStandalone ? "Đề thi ngoài" : "Đề trong khoá học"}{" "}
                      • {exam.questionCount || exam.questions?.length || 0} câu
                      hỏi • {exam.durationMinutes} phút • Đạt từ{" "}
                      {formatScoreNumber(
                        (maxScore * (exam.passScore || 50)) / 100
                      )}
                      /{formatScoreNumber(maxScore)}đ ({exam.passScore || 50}%)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/exams/${exam.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm hover:bg-emerald-100"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Mở đề</span>
                    </Link>
                    <ShareButton title={exam.title} url={shareUrl} size="sm" />
                    <Link
                      href={`/admin/exams/${exam.id}/edit`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm hover:bg-indigo-100"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Sửa &amp; Set điểm</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(exam)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs sm:text-sm hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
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
