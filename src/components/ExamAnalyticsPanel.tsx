"use client";

import React, { useMemo } from "react";
import {
  BarChart3,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  Target,
} from "lucide-react";
import { formatScoreNumber } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Exam, ExamAttempt, ExamQuestion, QuestionType } from "@/types";

interface FormatStat {
  type: QuestionType;
  label: string;
  total: number;
  correct: number;
  wrong: number;
  accuracy: number;
  barColor: string;
  badgeCls: string;
}

const FORMAT_META: Record<
  QuestionType,
  { label: string; barColor: string; badgeCls: string }
> = {
  multiple_choice: {
    label: "Trắc nghiệm 4 phương án",
    barColor: "bg-indigo-500",
    badgeCls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  true_false: {
    label: "Trắc nghiệm Đúng / Sai",
    barColor: "bg-emerald-500",
    badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  short_answer: {
    label: "Trả lời ngắn",
    barColor: "bg-amber-500",
    badgeCls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  essay: {
    label: "Tự luận",
    barColor: "bg-purple-500",
    badgeCls: "bg-purple-50 text-purple-700 border-purple-200",
  },
};

function normalizeShort(s: string): string {
  return s.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
}

function isQuestionCorrectForAttempt(
  q: ExamQuestion,
  attempt: ExamAttempt
): boolean {
  const qType: QuestionType = q.type || "multiple_choice";
  const ans = attempt.detailedAnswers?.[q.id];

  if (qType === "multiple_choice") {
    const picked = ans?.choiceIndex ?? attempt.answers?.[q.id];
    return picked === q.correctIndex;
  }
  if (qType === "true_false") {
    const stmts = q.statements || [];
    if (stmts.length === 0) return false;
    return stmts.every((st) => ans?.tfAnswers?.[st.id] === st.isCorrect);
  }
  if (qType === "short_answer") {
    const userText = ans?.shortText || "";
    if (!userText.trim()) return false;
    const norm = normalizeShort(userText);
    const accepted = [
      q.shortAnswerCorrect || "",
      ...(q.shortAnswerAccepted || []),
    ]
      .map(normalizeShort)
      .filter(Boolean);
    return accepted.includes(norm);
  }
  if (qType === "essay") {
    const g = attempt.essayGrades?.[q.id];
    if (!g || g.maxPoints <= 0) return false;
    return g.score >= g.maxPoints * 0.5;
  }
  return false;
}

export interface SubjectHistoryPoint {
  id: string;
  label: string;
  scorePct: number;
  earnedScore?: number;
  maxScore?: number;
  submittedAt: number;
  isCurrent?: boolean;
}

interface ExamAnalyticsPanelProps {
  exam: Exam;
  attempt: ExamAttempt;
  subjectHistory?: SubjectHistoryPoint[];
}

export function ExamAnalyticsPanel({
  exam,
  attempt,
  subjectHistory = [],
}: ExamAnalyticsPanelProps) {
  const formatStats = useMemo<FormatStat[]>(() => {
    const buckets: Record<QuestionType, { total: number; correct: number }> = {
      multiple_choice: { total: 0, correct: 0 },
      true_false: { total: 0, correct: 0 },
      short_answer: { total: 0, correct: 0 },
      essay: { total: 0, correct: 0 },
    };

    (exam.questions || []).forEach((q) => {
      const t: QuestionType = q.type || "multiple_choice";
      buckets[t].total += 1;
      if (isQuestionCorrectForAttempt(q, attempt)) {
        buckets[t].correct += 1;
      }
    });

    return (
      ["multiple_choice", "true_false", "short_answer", "essay"] as QuestionType[]
    )
      .filter((t) => buckets[t].total > 0)
      .map((t) => {
        const { total, correct } = buckets[t];
        const wrong = total - correct;
        const accuracy = Math.round((correct / total) * 100);
        return {
          type: t,
          label: FORMAT_META[t].label,
          total,
          correct,
          wrong,
          accuracy,
          barColor: FORMAT_META[t].barColor,
          badgeCls: FORMAT_META[t].badgeCls,
        };
      });
  }, [exam.questions, attempt]);

  const weakestFormat = useMemo(() => {
    const withMistakes = formatStats.filter((f) => f.wrong > 0);
    if (withMistakes.length === 0) return null;
    return [...withMistakes].sort(
      (a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong
    )[0];
  }, [formatStats]);

  // Subject chart points (chronological, up to last 8 attempts)
  const chartPoints = useMemo(() => {
    const sorted = [...subjectHistory].sort(
      (a, b) => a.submittedAt - b.submittedAt
    );
    return sorted.slice(-8);
  }, [subjectHistory]);

  const subjectAvg = useMemo(() => {
    if (chartPoints.length === 0) return attempt.score;
    const sum = chartPoints.reduce((acc, p) => acc + p.scorePct, 0);
    return Math.round(sum / chartPoints.length);
  }, [chartPoints, attempt.score]);

  const prevDelta = useMemo(() => {
    if (chartPoints.length < 2) return null;
    const last = chartPoints[chartPoints.length - 1];
    const prev = chartPoints[chartPoints.length - 2];
    return last.scorePct - prev.scorePct;
  }, [chartPoints]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. PER-FORMAT MISTAKE ANALYSIS */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Phân tích theo dạng thức câu hỏi
              </h3>
              <p className="text-xs text-slate-500">
                Nhận diện nhanh dạng bài bạn hay sai để ôn tập trúng điểm yếu
              </p>
            </div>
          </div>
        </div>

        {weakestFormat ? (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/90 flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold">Cần cải thiện nhất: </span>
              <span className="font-bold text-rose-700">
                {weakestFormat.label}
              </span>{" "}
              (sai <strong>{weakestFormat.wrong}/{weakestFormat.total}</strong>{" "}
              câu · đúng {weakestFormat.accuracy}%).
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Xuất sắc! Bạn làm đúng 100% ở tất cả các dạng thức câu hỏi.</span>
          </div>
        )}

        <div className="space-y-3.5 pt-1">
          {formatStats.map((st) => (
            <div key={st.type} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full border",
                    st.badgeCls
                  )}
                >
                  {st.label}
                </span>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="text-emerald-700">Đúng {st.correct}</span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={
                      st.wrong > 0 ? "text-rose-600 font-extrabold" : "text-slate-400"
                    }
                  >
                    Sai {st.wrong}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-extrabold">
                    {st.accuracy}%
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", st.barColor)}
                  style={{ width: `${st.accuracy}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. SUBJECT PROGRESS CHART */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Biểu đồ tiến bộ môn {exam.category || "Tổng hợp"}
              </h3>
              <p className="text-xs text-slate-500">
                Trung bình môn: <strong className="text-indigo-700">{subjectAvg}%</strong> ({chartPoints.length} lần làm gần nhất)
              </p>
            </div>
          </div>

          {prevDelta !== null && (
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0",
                prevDelta >= 0
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              )}
            >
              {prevDelta >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {prevDelta >= 0 ? `+${prevDelta}%` : `${prevDelta}%`}
            </span>
          )}
        </div>

        {/* Clean Responsive Bar Chart */}
        <div className="flex-1 flex items-end justify-around gap-2 pt-6 pb-2 px-2 min-h-[170px] rounded-2xl bg-slate-50/80 border border-slate-100">
          {chartPoints.map((pt, i) => {
            const heightPct = Math.max(8, Math.min(100, pt.scorePct));
            return (
              <div
                key={pt.id || i}
                className="flex-1 flex flex-col items-center gap-1.5 max-w-[64px]"
              >
                <span
                  className={cn(
                    "text-[11px] font-extrabold tabular-nums",
                    pt.isCurrent ? "text-indigo-700" : "text-slate-600"
                  )}
                >
                  {pt.earnedScore !== undefined && pt.maxScore !== undefined
                    ? `${formatScoreNumber(pt.earnedScore)}đ`
                    : `${pt.scorePct}%`}
                </span>
                <div className="w-full h-28 flex items-end justify-center">
                  <div
                    className={cn(
                      "w-full max-w-[34px] rounded-t-xl transition-all duration-500",
                      pt.isCurrent
                        ? "bg-gradient-to-t from-indigo-600 to-violet-500 shadow-sm"
                        : pt.scorePct >= 70
                        ? "bg-emerald-400/85"
                        : pt.scorePct >= 50
                        ? "bg-amber-400/85"
                        : "bg-rose-400/85"
                    )}
                    style={{ height: `${heightPct}%` }}
                    title={`${pt.label}: ${pt.scorePct}%`}
                  />
                </div>
                <span
                  className={cn(
                    "text-[10px] font-bold truncate max-w-full",
                    pt.isCurrent ? "text-indigo-700 font-extrabold" : "text-slate-500"
                  )}
                >
                  {pt.isCurrent ? "Lần này" : `Lần ${i + 1}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
