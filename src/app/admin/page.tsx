"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  FileCheck2,
  FolderOpen,
  Users,
  Plus,
  ArrowRight,
  Trophy,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Eye,
  BarChart3,
  GraduationCap,
  Activity,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { FprepLoader } from "@/components/FprepLoader";
import { SubjectIcon } from "@/components/SubjectIcon";
import {
  listCourses,
  listExams,
  listMaterials,
  listUsers,
  listAllExamAttempts,
  listAllEnrollments,
} from "@/lib/firestore-service";
import { formatScoreNumber } from "@/lib/constants";
import { formatDateTime, cn } from "@/lib/utils";
import type { Course, Enrollment, Exam, ExamAttempt, Material, UserProfile } from "@/types";

export default function AdminDashboardPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      listCourses(false),
      listExams(false),
      listMaterials(false),
      listUsers(),
      listAllExamAttempts(),
      listAllEnrollments().catch(() => [] as Enrollment[]),
    ])
      .then(([c, e, m, u, a, enr]) => {
        setCourses(c);
        setExams(e);
        setMaterials(m);
        setUsers(u);
        setAttempts(a);
        setEnrollments(enr);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const examMap = useMemo(() => {
    const map: Record<string, Exam> = {};
    exams.forEach((e) => {
      map[e.id] = e;
    });
    return map;
  }, [exams]);

  // 7-day submission trend
  const last7Days = useMemo(() => {
    const days: { key: string; label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      days.push({ key, label, count: 0 });
    }
    const dayIdx = new Map(days.map((d, idx) => [d.key, idx]));
    attempts.forEach((a) => {
      if (!a.submittedAt) return;
      const d = new Date(a.submittedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      const idx = dayIdx.get(key);
      if (idx !== undefined) days[idx].count += 1;
    });
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return { days, maxCount };
  }, [attempts]);

  // Top exams by submissions
  const topExams = useMemo(() => {
    const map = new Map<
      string,
      { examId: string; title: string; category: string; count: number; totalPct: number; passed: number }
    >();
    attempts.forEach((a) => {
      const ex = examMap[a.examId];
      const cur = map.get(a.examId) || {
        examId: a.examId,
        title: ex?.title || a.examTitle,
        category: ex?.category || "Tổng hợp",
        count: 0,
        totalPct: 0,
        passed: 0,
      };
      cur.count += 1;
      cur.totalPct += a.score;
      if (a.passed) cur.passed += 1;
      map.set(a.examId, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [attempts, examMap]);

  const passRate =
    attempts.length > 0
      ? Math.round(
          (attempts.filter((a) => a.passed).length / attempts.length) * 100
        )
      : 0;

  const cards = [
    {
      label: "Khoá học",
      value: courses.length,
      href: "/admin/courses",
      icon: BookOpen,
      color: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Đề thi",
      value: exams.length,
      href: "/admin/exams",
      icon: FileCheck2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Lượt nộp bài",
      value: attempts.length,
      href: "/admin/submissions",
      icon: ClipboardCheck,
      color: "bg-purple-50 text-purple-600",
    },
    {
      label: "Đăng ký khoá",
      value: enrollments.length,
      href: "/admin/courses",
      icon: GraduationCap,
      color: "bg-sky-50 text-sky-600",
    },
    {
      label: "Học liệu số",
      value: materials.length,
      href: "/admin/materials",
      icon: FolderOpen,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Người dùng",
      value: users.length,
      href: "/admin/users",
      icon: Users,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <AdminGuard>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-soft">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Bảng theo dõi chung Hệ thống
            </h1>
            <p className="text-slate-600 mt-1 text-sm">
              Tổng quan khoá học, đề thi, lượt nộp bài và hoạt động học tập toàn hệ thống theo thời gian thực.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin/submissions"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 font-bold text-sm hover:bg-purple-100"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Quản lý nộp bài</span>
            </Link>
            <Link
              href="/admin/courses"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo khoá học</span>
            </Link>
            <Link
              href="/admin/exams/import"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Nhập đề JSON/AI</span>
            </Link>
          </div>
        </div>

        {/* 6 System KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                href={c.href}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 hover:border-indigo-300 hover:shadow-md transition-all space-y-2.5"
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {c.label}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {loading ? "…" : c.value}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {loading ? (
          <FprepLoader subtext="Đang tổng hợp số liệu toàn hệ thống..." />
        ) : (
          <>
            {/* Charts Row: 7-Day Submissions + Top Active Exams */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 7-Day Activity Chart */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Activity className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Lượt nộp bài 7 ngày gần nhất
                      </h2>
                      <p className="text-xs text-slate-500">
                        Tỉ lệ đạt toàn hệ thống:{" "}
                        <strong className="text-emerald-600">{passRate}%</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-end justify-around gap-2 pt-6 pb-2 px-2 min-h-[175px] rounded-2xl bg-slate-50/80 border border-slate-100">
                  {last7Days.days.map((d) => {
                    const pct = Math.max(
                      8,
                      Math.round((d.count / last7Days.maxCount) * 100)
                    );
                    return (
                      <div
                        key={d.key}
                        className="flex-1 flex flex-col items-center gap-1.5"
                      >
                        <span className="text-[11px] font-extrabold text-indigo-700 tabular-nums">
                          {d.count}
                        </span>
                        <div className="w-full h-28 flex items-end justify-center">
                          <div
                            className={cn(
                              "w-full max-w-[30px] rounded-t-xl transition-all duration-500",
                              d.count > 0
                                ? "bg-gradient-to-t from-indigo-600 to-violet-500"
                                : "bg-slate-200"
                            )}
                            style={{ height: d.count > 0 ? `${pct}%` : "8%" }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">
                          {d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top Active Exams Table */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <BarChart3 className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="font-display font-bold text-base text-slate-900">
                        Đề thi có nhiều lượt làm nhất
                      </h2>
                      <p className="text-xs text-slate-500">
                        Theo dõi điểm trung bình và tỉ lệ đạt của từng đề
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/admin/submissions"
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {topExams.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-10">
                    Chưa có lượt nộp bài nào trên hệ thống.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {topExams.map((row) => {
                      const avg = Math.round(row.totalPct / row.count);
                      const pass = Math.round((row.passed / row.count) * 100);
                      return (
                        <div
                          key={row.examId}
                          className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <SubjectIcon subject={row.category} size="sm" />
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-slate-900 truncate">
                                {row.title}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-500">
                                {row.category} · {row.count} lượt nộp
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-extrabold shrink-0">
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
                              TB {avg}%
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                              Đạt {pass}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Recent System-Wide Submissions Table */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
                    Bài nộp mới nhất toàn hệ thống
                  </h2>
                </div>
                <Link
                  href="/admin/submissions"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100"
                >
                  <span>Mở Quản lý nộp bài đầy đủ</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {attempts.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Chưa có lượt nộp bài nào.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-6">Học viên</th>
                        <th className="py-3 px-4">Đề thi</th>
                        <th className="py-3 px-4 text-center">Điểm</th>
                        <th className="py-3 px-4 text-center">Kết quả</th>
                        <th className="py-3 px-4">Thời gian nộp</th>
                        <th className="py-3 px-6 text-right">Xem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {attempts.slice(0, 8).map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-6 font-bold text-slate-900">
                            {a.userName || "Học viên"}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700 max-w-xs truncate">
                            {a.examTitle}
                          </td>
                          <td className="py-3 px-4 text-center font-extrabold text-indigo-700">
                            {a.earnedScore !== undefined && a.maxScore
                              ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}`
                              : `${a.score}%`}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold",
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
                          <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTime(a.submittedAt)}
                          </td>
                          <td className="py-3 px-6 text-right">
                            <Link
                              href={`/my-attempts/${a.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Xem bài
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminGuard>
  );
}
