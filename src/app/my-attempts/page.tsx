"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  History,
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  LogIn,
  FileCheck2,
  Eye,
  BarChart3,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listExams, listUserExamAttempts } from "@/lib/firestore-service";
import { FprepLoader } from "@/components/FprepLoader";
import { SubjectIcon } from "@/components/SubjectIcon";
import { formatDateTime, formatSeconds, cn } from "@/lib/utils";
import { formatScoreNumber } from "@/lib/constants";
import type { Exam, ExamAttempt } from "@/types";

export default function MyAttemptsPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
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
    ])
      .then(([att, ex]) => {
        setAttempts(att);
        setExams(ex);
      })
      .finally(() => setLoading(false));
  }, [user, isAdmin, authLoading]);

  const examSubjectMap = useMemo(() => {
    const map = new Map<string, string>();
    exams.forEach((ex) => map.set(ex.id, ex.category || "Tổng hợp"));
    return map;
  }, [exams]);

  const subjectChartStats = useMemo(() => {
    const groups = new Map<
      string,
      { subject: string; count: number; totalPct: number; bestPct: number }
    >();
    attempts.forEach((a) => {
      const subj = examSubjectMap.get(a.examId) || "Tổng hợp";
      const cur = groups.get(subj) || {
        subject: subj,
        count: 0,
        totalPct: 0,
        bestPct: 0,
      };
      cur.count += 1;
      cur.totalPct += a.score;
      cur.bestPct = Math.max(cur.bestPct, a.score);
      groups.set(subj, cur);
    });
    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        avgPct: Math.round(g.totalPct / g.count),
      }))
      .sort((a, b) => b.count - a.count);
  }, [attempts, examSubjectMap]);

  const visibleAttempts = useMemo(() => {
    if (selectedSubject === "all") return attempts;
    return attempts.filter(
      (a) => (examSubjectMap.get(a.examId) || "Tổng hợp") === selectedSubject
    );
  }, [attempts, selectedSubject, examSubjectMap]);

  if (!authLoading && !user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-xl mx-auto shadow-soft">
        <History className="w-12 h-12 text-emerald-500 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Lịch sử làm bài
        </h1>
        <p className="text-slate-600">
          Đăng nhập bằng Google để lưu, xem lại chi tiết bài làm và theo dõi biểu đồ tiến bộ theo từng môn.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-base hover:bg-indigo-700"
        >
          <LogIn className="w-5 h-5" />
          <span>Đăng nhập Google</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Lịch sử làm bài &amp; Biểu đồ theo môn
          </h1>
          <p className="text-slate-600 mt-1 text-sm sm:text-base">
            Xem lại chi tiết từng bài đã làm, phân tích dạng thức hay sai và theo dõi tiến bộ theo từng môn học.
          </p>
        </div>
        <Link
          href="/chuc-nang/luyen-de"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-sm hover:bg-emerald-100 shrink-0"
        >
          <FileCheck2 className="w-4 h-4" />
          <span>Làm thêm đề mới</span>
        </Link>
      </div>

      {loading ? (
        <FprepLoader subtext="Đang tổng hợp lịch sử làm bài và biểu đồ theo môn..." />
      ) : attempts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <Trophy className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            Chưa có lượt làm đề nào
          </h3>
          <Link
            href="/chuc-nang/luyen-de"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700"
          >
            <span>Bắt đầu luyện đề ngay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <>
          {/* SUBJECT PERFORMANCE CHART */}
          {subjectChartStats.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <BarChart3 className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
                      Biểu đồ điểm trung bình theo môn
                    </h2>
                    <p className="text-xs text-slate-500">
                      Bấm vào từng môn để lọc danh sách bài làm bên dưới
                    </p>
                  </div>
                </div>
                {selectedSubject !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedSubject("all")}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Hiện tất cả môn ({attempts.length})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {subjectChartStats.map((st) => {
                  const active = selectedSubject === st.subject;
                  return (
                    <button
                      key={st.subject}
                      type="button"
                      onClick={() =>
                        setSelectedSubject(active ? "all" : st.subject)
                      }
                      className={cn(
                        "text-left p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-2.5",
                        active
                          ? "border-indigo-600 bg-indigo-50/70 shadow-xs"
                          : "border-slate-200 bg-slate-50/50 hover:border-indigo-300"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <SubjectIcon subject={st.subject} size="sm" />
                          <span className="font-extrabold text-sm text-slate-900 truncate">
                            {st.subject}
                          </span>
                        </div>
                        <span className="text-sm font-extrabold text-indigo-700 shrink-0">
                          TB {st.avgPct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            st.avgPct >= 75
                              ? "bg-emerald-500"
                              : st.avgPct >= 50
                              ? "bg-indigo-500"
                              : "bg-amber-500"
                          )}
                          style={{ width: `${st.avgPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                        <span>{st.count} lần làm</span>
                        <span>Cao nhất: {st.bestPct}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ATTEMPTS LIST */}
          <div className="space-y-3">
            {visibleAttempts.map((a) => {
              const subj = examSubjectMap.get(a.examId) || "Tổng hợp";
              return (
                <div
                  key={a.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold",
                          a.passed
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        )}
                      >
                        {a.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {a.passed ? "Đạt" : "Chưa đạt"}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                        {subj}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(a.submittedAt)}
                      </span>
                    </div>
                    <h3 className="font-bold text-base sm:text-lg text-slate-900 truncate">
                      {a.examTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                      <span>
                        Đúng:{" "}
                        <strong className="text-slate-900">
                          {a.correctCount}/{a.totalQuestions}
                        </strong>{" "}
                        câu
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatSeconds(a.timeSpentSeconds)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-right mr-1">
                      <p className="text-xs font-semibold text-slate-500">Điểm</p>
                      <p
                        className={cn(
                          "text-2xl font-extrabold",
                          a.passed ? "text-emerald-600" : "text-rose-600"
                        )}
                      >
                        {a.earnedScore !== undefined && a.maxScore
                          ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}`
                          : `${a.score}%`}
                      </p>
                    </div>
                    <Link
                      href={`/my-attempts/${a.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs sm:text-sm hover:bg-indigo-700 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Xem lại &amp; Phân tích</span>
                    </Link>
                    <Link
                      href={`/exams/${a.examId}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-200 transition-colors"
                    >
                      <span>Làm lại</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
