"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Search,
  Download,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  Trophy,
  BarChart3,
  FileCheck2,
  ExternalLink,
  Pencil,
  RefreshCw,
  FilePenLine,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { FprepLoader } from "@/components/FprepLoader";
import { SubjectIcon } from "@/components/SubjectIcon";
import {
  listAllExamAttempts,
  listExams,
  deleteExamAttempt,
} from "@/lib/firestore-service";
import { SUBJECT_NAMES, formatScoreNumber } from "@/lib/constants";
import { formatDateTime, formatSeconds, cn } from "@/lib/utils";
import type { Exam, ExamAttempt } from "@/types";

type SubTab = "submissions" | "by_exam";

export default function AdminSubmissionsPage() {
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<SubTab>("submissions");

  // Filters
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "passed" | "failed" | "pending_essay"
  >("all");

  const loadData = async () => {
    setLoading(true);
    try {
      const [att, ex] = await Promise.all([
        listAllExamAttempts(),
        listExams(false),
      ]);
      setAttempts(att);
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

  const examMap = useMemo(() => {
    const map: Record<string, Exam> = {};
    exams.forEach((e) => {
      map[e.id] = e;
    });
    return map;
  }, [exams]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter((a) => {
      const ex = examMap[a.examId];
      const subj = ex?.category || "Tổng hợp";
      if (subjectFilter !== "all" && subj !== subjectFilter) return false;
      if (examFilter !== "all" && a.examId !== examFilter) return false;
      if (statusFilter === "passed" && !a.passed) return false;
      if (statusFilter === "failed" && a.passed) return false;
      if (statusFilter === "pending_essay") {
        const hasE =
          a.hasEssay ||
          a.gradingStatus === "pending_review" ||
          Boolean(a.essayGrades && Object.keys(a.essayGrades).length > 0);
        if (!hasE || a.gradingStatus === "graded") return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          (a.userName || "").toLowerCase().includes(q) ||
          (a.examTitle || "").toLowerCase().includes(q) ||
          subj.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [attempts, examMap, subjectFilter, examFilter, statusFilter, search]);

  // Global KPI stats
  const kpis = useMemo(() => {
    const total = attempts.length;
    const passed = attempts.filter((a) => a.passed).length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const avgPct =
      total > 0
        ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / total)
        : 0;
    const uniqueStudents = new Set(attempts.map((a) => a.userId)).size;
    return { total, passed, passRate, avgPct, uniqueStudents };
  }, [attempts]);

  // Per-Exam aggregated stats
  const examBreakdown = useMemo(() => {
    const buckets = new Map<
      string,
      {
        examId: string;
        title: string;
        category: string;
        examPeriod?: string;
        count: number;
        passedCount: number;
        totalPct: number;
        maxPct: number;
        latestAt: number;
      }
    >();

    exams.forEach((ex) => {
      buckets.set(ex.id, {
        examId: ex.id,
        title: ex.title,
        category: ex.category || "Tổng hợp",
        examPeriod: ex.examPeriod,
        count: 0,
        passedCount: 0,
        totalPct: 0,
        maxPct: 0,
        latestAt: 0,
      });
    });

    attempts.forEach((a) => {
      const ex = examMap[a.examId];
      const cur = buckets.get(a.examId) || {
        examId: a.examId,
        title: a.examTitle,
        category: ex?.category || "Tổng hợp",
        examPeriod: ex?.examPeriod,
        count: 0,
        passedCount: 0,
        totalPct: 0,
        maxPct: 0,
        latestAt: 0,
      };
      cur.count += 1;
      if (a.passed) cur.passedCount += 1;
      cur.totalPct += a.score;
      cur.maxPct = Math.max(cur.maxPct, a.score);
      cur.latestAt = Math.max(cur.latestAt, a.submittedAt || 0);
      buckets.set(a.examId, cur);
    });

    return Array.from(buckets.values())
      .filter((item) => {
        if (subjectFilter !== "all" && item.category !== subjectFilter)
          return false;
        if (search.trim()) {
          return item.title.toLowerCase().includes(search.toLowerCase());
        }
        return true;
      })
      .sort((a, b) => b.count - a.count || b.latestAt - a.latestAt);
  }, [exams, attempts, examMap, subjectFilter, search]);

  const handleDeleteAttempt = async (a: ExamAttempt) => {
    if (
      !window.confirm(
        `Xóa bài nộp của "${a.userName}" ở đề "${a.examTitle}"?`
      )
    ) {
      return;
    }
    try {
      await deleteExamAttempt(a.id);
      setAttempts((prev) => prev.filter((item) => item.id !== a.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xóa bài nộp thất bại");
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Học viên",
      "Đề thi",
      "Môn học",
      "Điểm đạt",
      "Thang điểm",
      "Tỉ lệ (%)",
      "Số câu đúng",
      "Tổng câu",
      "Thời gian (giây)",
      "Kết quả",
      "Thời điểm nộp",
    ];
    const rows = filteredAttempts.map((a) => {
      const ex = examMap[a.examId];
      return [
        a.userName || "Học viên",
        a.examTitle || "",
        ex?.category || "Tổng hợp",
        a.earnedScore ?? "",
        a.maxScore ?? ex?.maxScore ?? 10,
        a.score,
        a.correctCount,
        a.totalQuestions,
        a.timeSpentSeconds,
        a.passed ? "Đạt" : "Chưa đạt",
        formatDateTime(a.submittedAt),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",");
    });

    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fprep-nop-bai-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminGuard>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <ClipboardCheck className="w-7 h-7 text-indigo-600" />
              Quản lý Nộp bài &amp; Theo dõi Đề thi
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Theo dõi toàn bộ lượt làm bài của học viên, xem chi tiết từng bài nộp và thống kê chất lượng theo từng đề thi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              disabled={filteredAttempts.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Excel (CSV)</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>TỔNG LƯỢT NỘP BÀI</span>
              <ClipboardCheck className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900">
              {loading ? "…" : kpis.total}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>TỈ LỆ ĐẠT</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-3xl font-extrabold text-emerald-600">
              {loading ? "…" : `${kpis.passRate}%`}
            </p>
            <p className="text-[11px] font-semibold text-slate-400">
              {kpis.passed}/{kpis.total} bài đạt yêu cầu
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>ĐIỂM TB HỆ THỐNG</span>
              <Trophy className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-3xl font-extrabold text-indigo-600">
              {loading ? "…" : `${kpis.avgPct}%`}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>HỌC VIÊN THAM GIA</span>
              <Users className="w-4 h-4 text-sky-500" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900">
              {loading ? "…" : kpis.uniqueStudents}
            </p>
          </div>
        </div>

        {/* Mode Tabs + Filters */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-soft space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setTab("submissions")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer",
                  tab === "submissions"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <ClipboardCheck className="w-4 h-4" />
                Danh sách bài nộp ({filteredAttempts.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("by_exam")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer",
                  tab === "by_exam"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <BarChart3 className="w-4 h-4" />
                Thống kê theo từng Đề ({examBreakdown.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === "submissions"
                    ? "Tìm theo tên học viên hoặc tên đề..."
                    : "Tìm theo tên đề thi..."
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700"
            >
              <option value="all">Tất cả môn học</option>
              {SUBJECT_NAMES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {tab === "submissions" && (
              <>
                <select
                  value={examFilter}
                  onChange={(e) => setExamFilter(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 max-w-xs"
                >
                  <option value="all">Tất cả đề thi</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as
                        | "all"
                        | "passed"
                        | "failed"
                        | "pending_essay"
                    )
                  }
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700"
                >
                  <option value="all">Tất cả kết quả</option>
                  <option value="pending_essay">Chờ chấm tự luận</option>
                  <option value="passed">Chỉ bài Đạt</option>
                  <option value="failed">Chỉ bài Chưa đạt</option>
                </select>
              </>
            )}
          </div>
        </div>

        {/* Main Table Content */}
        {loading ? (
          <FprepLoader subtext="Đang tải danh sách bài nộp toàn hệ thống..." />
        ) : tab === "submissions" ? (
          filteredAttempts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-2">
              <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700">
                Chưa có bài nộp nào khớp bộ lọc
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-5">Học viên</th>
                      <th className="py-3.5 px-4">Đề thi &amp; Môn</th>
                      <th className="py-3.5 px-4 text-center">Điểm số</th>
                      <th className="py-3.5 px-4 text-center">Số câu đúng</th>
                      <th className="py-3.5 px-4 text-center">Thời gian</th>
                      <th className="py-3.5 px-4 text-center">Kết quả</th>
                      <th className="py-3.5 px-4">Thời điểm nộp</th>
                      <th className="py-3.5 px-5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredAttempts.map((a) => {
                      const ex = examMap[a.examId];
                      const subj = ex?.category || "Tổng hợp";
                      return (
                        <tr
                          key={a.id}
                          className="hover:bg-indigo-50/25 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <p className="font-bold text-slate-900">
                              {a.userName || "Học viên"}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono truncate max-w-[140px]">
                              {a.userId}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="font-bold text-slate-800 truncate">
                              {a.examTitle}
                            </p>
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold">
                              {subj}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <p className="font-extrabold text-indigo-700">
                              {a.earnedScore !== undefined && a.maxScore
                                ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}`
                                : `${a.score}%`}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-400">
                              ({a.score}%)
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                            {a.correctCount}/{a.totalQuestions}
                          </td>
                          <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {formatSeconds(a.timeSpentSeconds)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold",
                                a.passed
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              )}
                            >
                              {a.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              {a.passed ? "Đạt" : "Chưa đạt"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">
                            {formatDateTime(a.submittedAt)}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {(a.hasEssay ||
                                a.gradingStatus === "pending_review" ||
                                (a.essayGrades &&
                                  Object.keys(a.essayGrades).length > 0)) && (
                                <Link
                                  href={`/admin/submissions/${a.id}/grade`}
                                  className={cn(
                                    "inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold",
                                    a.gradingStatus === "graded"
                                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                      : "bg-purple-600 text-white hover:bg-purple-700 shadow-xs"
                                  )}
                                  title="Chấm bài tự luận"
                                >
                                  <FilePenLine className="w-3.5 h-3.5" />
                                  <span>
                                    {a.gradingStatus === "graded"
                                      ? "Sửa điểm TL"
                                      : "Chấm tự luận"}
                                  </span>
                                </Link>
                              )}
                              <Link
                                href={`/my-attempts/${a.id}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold"
                                title="Xem chi tiết bài làm"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem bài</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDeleteAttempt(a)}
                                className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Xóa bài nộp"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : (
          /* TAB 2: PER-EXAM MONITORING TABLE */
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Đề thi</th>
                    <th className="py-3.5 px-4">Môn học</th>
                    <th className="py-3.5 px-4 text-center">Lượt nộp</th>
                    <th className="py-3.5 px-4 text-center">Điểm TB</th>
                    <th className="py-3.5 px-4 text-center">Cao nhất</th>
                    <th className="py-3.5 px-4 text-center">Tỉ lệ đạt</th>
                    <th className="py-3.5 px-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {examBreakdown.map((row) => {
                    const avgPct =
                      row.count > 0 ? Math.round(row.totalPct / row.count) : 0;
                    const passPct =
                      row.count > 0
                        ? Math.round((row.passedCount / row.count) * 100)
                        : 0;
                    return (
                      <tr
                        key={row.examId}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-5 max-w-sm">
                          <p className="font-bold text-slate-900 truncate">
                            {row.title}
                          </p>
                          {row.examPeriod && (
                            <span className="text-[11px] font-semibold text-amber-700">
                              {row.examPeriod}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-2">
                            <SubjectIcon subject={row.category} size="sm" />
                            <span className="text-xs font-bold text-slate-700">
                              {row.category}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setExamFilter(row.examId);
                              setTab("submissions");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-extrabold text-xs hover:bg-indigo-100 cursor-pointer"
                          >
                            {row.count} lượt
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-center font-extrabold text-slate-800">
                          {row.count > 0 ? `${avgPct}%` : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-extrabold text-emerald-700">
                          {row.count > 0 ? `${row.maxPct}%` : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {row.count > 0 ? (
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-full text-xs font-extrabold",
                                passPct >= 70
                                  ? "bg-emerald-100 text-emerald-800"
                                  : passPct >= 40
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-rose-100 text-rose-700"
                              )}
                            >
                              {passPct}%
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/exams/${row.examId}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Mở
                            </Link>
                            <Link
                              href={`/admin/exams/${row.examId}/edit`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Sửa
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
