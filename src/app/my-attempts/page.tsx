"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { listUserExamAttempts } from "@/lib/firestore-service";
import { formatDateTime, formatSeconds, cn } from "@/lib/utils";
import { formatScoreNumber } from "@/lib/constants";
import type { ExamAttempt } from "@/types";

export default function MyAttemptsPage() {
  const { user, loading: authLoading } = useAuth();
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    listUserExamAttempts(user.uid)
      .then(setAttempts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  if (!authLoading && !user) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-xl mx-auto">
        <History className="w-12 h-12 text-emerald-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">
          Lịch sử làm bài
        </h1>
        <p className="text-slate-600">
          Đăng nhập bằng Google để lưu và theo dõi toàn bộ kết quả các đề thi bạn đã làm.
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
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Lịch sử làm đề thi
          </h1>
          <p className="text-slate-600 mt-1">
            Xem lại điểm số, thời gian hoàn thành và luyện lại các đề thi để cải thiện kết quả.
          </p>
        </div>
        <Link
          href="/exams"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-sm hover:bg-emerald-100 shrink-0"
        >
          <FileCheck2 className="w-4 h-4" />
          <span>Làm thêm đề mới</span>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : attempts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <Trophy className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            Chưa có lượt làm đề nào
          </h3>
          <Link
            href="/exams"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700"
          >
            <span>Bắt đầu luyện đề ngay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {attempts.map((a) => (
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
                  <span className="text-xs text-slate-500">
                    {formatDateTime(a.submittedAt)}
                  </span>
                </div>
                <h3 className="font-bold text-base sm:text-lg text-slate-900 truncate">
                  {a.examTitle}
                </h3>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                  <span>
                    Đúng: <strong className="text-slate-900">{a.correctCount}/{a.totalQuestions}</strong> câu
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatSeconds(a.timeSpentSeconds)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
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
                  href={`/exams/${a.examId}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-sm hover:bg-indigo-100 transition-colors"
                >
                  <span>Làm lại</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
