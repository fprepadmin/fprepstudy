"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  Sparkles,
  LogIn,
  Clock,
  CheckCircle2,
  TrendingUp,
  FileCheck2,
  BookOpen,
  Award,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  listUserExamAttempts,
  listExams,
  listUserEnrollments,
  listCourses,
} from "@/lib/firestore-service";
import { SubjectIcon } from "@/components/SubjectIcon";
import { formatDate, formatDateTime, formatSeconds, cn } from "@/lib/utils";
import { formatScoreNumber } from "@/lib/constants";
import type { Course, Enrollment, Exam, ExamAttempt } from "@/types";

type PeriodKey = "yesterday" | "today" | "7d" | "30d" | "all";

interface EnrichedAttempt extends ExamAttempt {
  subject: string;
  examPeriod?: string;
}

function getDateRange(key: PeriodKey): { start: number; end: number; label: string } {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  if (key === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return {
      start: start.getTime(),
      end: endOfToday.getTime(),
      label: formatDate(start.getTime()),
    };
  }
  if (key === "yesterday") {
    const start = new Date(now);
    start.setDate(now.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: formatDate(start.getTime()),
    };
  }
  if (key === "7d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return {
      start: start.getTime(),
      end: endOfToday.getTime(),
      label: `${formatDate(start.getTime())} – ${formatDate(endOfToday.getTime())}`,
    };
  }
  if (key === "30d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return {
      start: start.getTime(),
      end: endOfToday.getTime(),
      label: `${formatDate(start.getTime())} – ${formatDate(endOfToday.getTime())}`,
    };
  }
  return {
    start: 0,
    end: endOfToday.getTime(),
    label: `Toàn bộ đến ${formatDate(endOfToday.getTime())}`,
  };
}

export default function StudyReportPage() {
  const { user, profile, isAdmin, loading: authLoading } = useAuth();
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const onlyPublished = !isAdmin;
    Promise.all([
      listUserExamAttempts(user.uid).catch((e) => {
        console.error("listUserExamAttempts error:", e);
        return [] as ExamAttempt[];
      }),
      listExams(onlyPublished).catch((e) => {
        console.error("listExams error:", e);
        return [] as Exam[];
      }),
      listUserEnrollments(user.uid).catch((e) => {
        console.error("listUserEnrollments error:", e);
        return [] as Enrollment[];
      }),
      listCourses(onlyPublished).catch((e) => {
        console.error("listCourses error:", e);
        return [] as Course[];
      }),
    ])
      .then(([att, ex, enr, c]) => {
        if (!mounted) return;
        setAttempts(att);
        setExams(ex);
        setEnrollments(enr);
        setCourses(c);
      })
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [user, isAdmin, authLoading]);

  const range = useMemo(() => getDateRange(period), [period]);

  const enrichedInPeriod = useMemo<EnrichedAttempt[]>(() => {
    const examMap = new Map(exams.map((e) => [e.id, e]));
    return attempts
      .filter((a) => a.submittedAt >= range.start && a.submittedAt <= range.end)
      .map((a) => {
        const exam = examMap.get(a.examId);
        return {
          ...a,
          subject: exam?.category || "Tổng hợp",
          examPeriod: exam?.examPeriod,
        };
      });
  }, [attempts, exams, range]);

  // Subject breakdown in this period
  const subjectBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        subject: string;
        count: number;
        totalScorePct: number;
        passedCount: number;
        totalSeconds: number;
      }
    >();

    enrichedInPeriod.forEach((a) => {
      const cur = map.get(a.subject) || {
        subject: a.subject,
        count: 0,
        totalScorePct: 0,
        passedCount: 0,
        totalSeconds: 0,
      };
      cur.count += 1;
      cur.totalScorePct += a.score || 0;
      if (a.passed) cur.passedCount += 1;
      cur.totalSeconds += a.timeSpentSeconds || 0;
      map.set(a.subject, cur);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avgPct: Math.round(item.totalScorePct / item.count),
        passRate: Math.round((item.passedCount / item.count) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [enrichedInPeriod]);

  const visibleAttempts = useMemo(() => {
    if (selectedSubject === "all") return enrichedInPeriod;
    return enrichedInPeriod.filter((a) => a.subject === selectedSubject);
  }, [enrichedInPeriod, selectedSubject]);

  const summary = useMemo(() => {
    const total = visibleAttempts.length;
    if (total === 0) {
      return { total: 0, avgPct: 0, passRate: 0, totalMinutes: 0 };
    }
    const sumPct = visibleAttempts.reduce((s, a) => s + (a.score || 0), 0);
    const passed = visibleAttempts.filter((a) => a.passed).length;
    const sec = visibleAttempts.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0);
    return {
      total,
      avgPct: Math.round(sumPct / total),
      passRate: Math.round((passed / total) * 100),
      totalMinutes: Math.max(1, Math.round(sec / 60)),
    };
  }, [visibleAttempts]);

  const enrolledCourseSummaries = useMemo(() => {
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    return enrollments
      .map((e) => {
        const c = courseMap.get(e.courseId);
        return c ? { enrollment: e, course: c } : null;
      })
      .filter(Boolean) as { enrollment: Enrollment; course: Course }[];
  }, [enrollments, courses]);

  const periodTabs: { key: PeriodKey; label: string }[] = [
    { key: "yesterday", label: "Hôm qua" },
    { key: "today", label: "Hôm nay" },
    { key: "7d", label: "7 ngày" },
    { key: "30d", label: "30 ngày" },
    { key: "all", label: "Tất cả" },
  ];

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 shadow-soft">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <BarChart3 className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Báo cáo quá trình học tập
        </h1>
        <p className="text-sm text-slate-600">
          Đăng nhập bằng tài khoản Google để xem bảng báo cáo kết quả chi tiết từng môn học và xuất báo cáo PDF.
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

  const studentCode = (user?.uid || "FPREP").slice(0, 6).toUpperCase();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT PANEL: MÔN HỌC & KHOÁ HỌC */}
      <aside className="lg:col-span-3 space-y-4 print:hidden">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft space-y-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            Môn học &amp; Khoá học
          </h2>

          {subjectBreakdown.length === 0 && enrolledCourseSummaries.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              Chưa có môn học nào trong kỳ này
            </p>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setSelectedSubject("all")}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer",
                  selectedSubject === "all"
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50"
                )}
              >
                <span>Tất cả môn học</span>
                <span className="px-2 py-0.5 rounded-full bg-white text-xs font-extrabold text-slate-600 border border-slate-200">
                  {enrichedInPeriod.length}
                </span>
              </button>

              {subjectBreakdown.map((item) => {
                const active = selectedSubject === item.subject;
                return (
                  <button
                    key={item.subject}
                    type="button"
                    onClick={() => setSelectedSubject(item.subject)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer",
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "hover:bg-slate-50 text-slate-700"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SubjectIcon subject={item.subject} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">
                          {item.subject}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-400">
                          TB {item.avgPct}% · {item.count} bài
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {enrolledCourseSummaries.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Khoá học đang theo
              </p>
              {enrolledCourseSummaries.slice(0, 4).map(({ enrollment, course }) => (
                <Link
                  key={enrollment.id}
                  href={`/courses/${course.id}/learn`}
                  className="block p-3 rounded-2xl bg-slate-50 hover:bg-indigo-50/50 border border-slate-200/70 transition-colors space-y-1.5"
                >
                  <p className="text-xs font-bold text-slate-800 line-clamp-1">
                    {course.title}
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${enrollment.progressPercent || 0}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-extrabold text-indigo-700">
                      {enrollment.progressPercent || 0}%
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT PANEL: CONTROLS + A4 REPORT DOCUMENT */}
      <div className="lg:col-span-9 space-y-4">
        {/* Top Period Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="text-sm text-slate-600 font-medium">
            Kỳ báo cáo:{" "}
            <strong className="text-slate-900">{range.label}</strong>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 shadow-soft">
              {periodTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setPeriod(t.key)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    period === t.key
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={visibleAttempts.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-soft hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải báo cáo</span>
            </button>
          </div>
        </div>

        {/* White A4 Report Sheet */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft p-6 sm:p-10 space-y-8">
          {/* Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="FPREP STUDY"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </div>

            <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 px-5 py-3.5 text-xs space-y-1 min-w-[230px]">
              <p className="text-slate-500">
                Học viên:{" "}
                <strong className="text-indigo-700">
                  {profile?.displayName || user?.displayName}
                </strong>
              </p>
              <p className="text-slate-500">
                Mã HV: <strong className="text-indigo-700 font-mono">{studentCode}</strong>
              </p>
              <p className="text-slate-500">
                Kỳ: <strong className="text-slate-800">{range.label}</strong>
              </p>
            </div>
          </div>

          {/* Document Title & Blue Divider */}
          <div className="space-y-2 pb-4 border-b-2 border-indigo-600">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              BÁO CÁO QUÁ TRÌNH HỌC TẬP
            </h1>
            <p className="text-sm text-slate-500">
              Theo dõi kết quả và sự tiến bộ theo thời gian
              {selectedSubject !== "all" ? ` — Môn ${selectedSubject}` : ""}
            </p>
          </div>

          {loading ? (
            <div className="space-y-4 py-8">
              <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
              <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
            </div>
          ) : visibleAttempts.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <BarChart3 className="w-8 h-8" />
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Chưa có bài làm trong kỳ này
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Chưa ghi nhận bài làm nào trong khoảng thời gian đã chọn. Thử chọn khoảng thời gian khác hoặc làm một đề luyện tập ngay.
              </p>
              <div className="pt-2 print:hidden">
                <Link
                  href="/exams"
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Vào luyện đề ngay
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* 4 Summary Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5 text-indigo-500" />
                    Tổng bài làm
                  </p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1">
                    {summary.total}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    Điểm trung bình
                  </p>
                  <p className="font-display text-2xl font-bold text-indigo-700 mt-1">
                    {summary.avgPct}%
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    Tỉ lệ đạt
                  </p>
                  <p className="font-display text-2xl font-bold text-emerald-600 mt-1">
                    {summary.passRate}%
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-sky-500" />
                    Thời gian luyện
                  </p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1">
                    {summary.totalMinutes}p
                  </p>
                </div>
              </div>

              {/* Per-Subject Results Table */}
              <div className="space-y-3">
                <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  Tổng hợp kết quả theo từng môn học
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 border-b border-slate-200/80">
                      <tr>
                        <th className="px-4 py-3">Môn học</th>
                        <th className="px-4 py-3 text-center">Số bài làm</th>
                        <th className="px-4 py-3 text-center">Điểm TB</th>
                        <th className="px-4 py-3 text-center">Tỉ lệ đạt</th>
                        <th className="px-4 py-3">Đánh giá</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subjectBreakdown
                        .filter(
                          (s) =>
                            selectedSubject === "all" ||
                            s.subject === selectedSubject
                        )
                        .map((row) => (
                          <tr key={row.subject} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <SubjectIcon subject={row.subject} size="sm" />
                                <span className="font-bold text-slate-900">
                                  {row.subject}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center font-bold text-slate-700">
                              {row.count}
                            </td>
                            <td className="px-4 py-3 text-center font-extrabold text-indigo-700">
                              {row.avgPct}%
                            </td>
                            <td className="px-4 py-3 text-center font-bold text-emerald-700">
                              {row.passRate}%
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "px-2.5 py-1 rounded-full text-xs font-bold",
                                  row.avgPct >= 80
                                    ? "bg-emerald-100 text-emerald-800"
                                    : row.avgPct >= 50
                                    ? "bg-indigo-100 text-indigo-800"
                                    : "bg-amber-100 text-amber-800"
                                )}
                              >
                                {row.avgPct >= 80
                                  ? "Xuất sắc"
                                  : row.avgPct >= 50
                                  ? "Đạt yêu cầu"
                                  : "Cần ôn thêm"}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detailed Attempts Table */}
              <div className="space-y-3">
                <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Chi tiết bài làm trong kỳ ({visibleAttempts.length})
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 border-b border-slate-200/80">
                      <tr>
                        <th className="px-4 py-3">Đề thi</th>
                        <th className="px-4 py-3">Môn</th>
                        <th className="px-4 py-3 text-center">Điểm số</th>
                        <th className="px-4 py-3 text-center">Thời gian</th>
                        <th className="px-4 py-3 text-right">Ngày làm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleAttempts.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">
                              {a.examTitle}
                            </p>
                            {a.examPeriod && (
                              <span className="text-[11px] font-semibold text-amber-700">
                                {a.examPeriod}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <SubjectIcon subject={a.subject} size="sm" />
                              <span className="text-xs font-semibold text-slate-700">
                                {a.subject}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-xs font-extrabold",
                                a.passed
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              )}
                            >
                              {a.earnedScore !== undefined && a.maxScore
                                ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}`
                                : `${a.score}%`}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                            {formatSeconds(a.timeSpentSeconds)}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-slate-500">
                            {formatDateTime(a.submittedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
