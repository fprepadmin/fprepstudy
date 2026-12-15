"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Sparkles,
  FileCheck2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  getExamAttemptById,
  getExamById,
  listExams,
  listUserExamAttempts,
  markAttemptGradeSeen,
} from "@/lib/firestore-service";
import { FprepLoader } from "@/components/FprepLoader";
import { LatexRenderer } from "@/components/LatexRenderer";
import {
  ExamAnalyticsPanel,
  type SubjectHistoryPoint,
} from "@/components/ExamAnalyticsPanel";
import { formatDateTime, formatSeconds, cn } from "@/lib/utils";
import { formatScoreNumber } from "@/lib/constants";
import type { Exam, ExamAttempt, ExamQuestion, QuestionType } from "@/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function normalizeShort(s: string): string {
  return s.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
}

function getQuestionPoints(exam: Exam, questionPoints?: number): number {
  const maxScore = exam.maxScore || 10;
  if (exam.scoringMode === "custom") {
    return questionPoints && questionPoints > 0 ? questionPoints : 1;
  }
  const count = exam.questions.length || 1;
  return maxScore / count;
}

function scoreTrueFalseEqual(
  q: ExamQuestion,
  tfAnswers: Record<string, boolean> | undefined,
  maxPts: number
): { earned: number; matched: number; total: number } {
  const stmts = q.statements || [];
  const total = stmts.length;
  if (total === 0) return { earned: 0, matched: 0, total: 0 };
  let matched = 0;
  stmts.forEach((st) => {
    if (tfAnswers && tfAnswers[st.id] === st.isCorrect) matched += 1;
  });
  return { earned: (matched / total) * maxPts, matched, total };
}

function isShortRight(q: ExamQuestion, userText?: string): boolean {
  if (!userText || !userText.trim()) return false;
  const norm = normalizeShort(userText);
  const accepted = [
    q.shortAnswerCorrect || "",
    ...(q.shortAnswerAccepted || []),
  ]
    .map(normalizeShort)
    .filter(Boolean);
  return accepted.includes(norm);
}

export default function AttemptReviewPage() {
  const params = useParams<{ id: string }>();
  const attemptId = params.id;
  const { user, isAdmin } = useAuth();

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [subjectHistory, setSubjectHistory] = useState<SubjectHistoryPoint[]>(
    []
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const att = await getExamAttemptById(attemptId);
        if (!active || !att) {
          if (active) setLoading(false);
          return;
        }
        setAttempt(att);

        // Automatically mark graded essay notification as seen when the student opens it
        if (
          user &&
          att.userId === user.uid &&
          att.gradingStatus === "graded" &&
          att.studentSeenGrade !== true
        ) {
          markAttemptGradeSeen(att.id).catch(() => {});
        }

        const ex = await getExamById(att.examId);
        if (!active) return;
        setExam(ex);

        if (user && ex) {
          const targetSubject = ex.category || "Tổng hợp";
          const [allAttempts, allExams] = await Promise.all([
            listUserExamAttempts(user.uid).catch(() => [] as ExamAttempt[]),
            listExams(!isAdmin).catch(() => [] as Exam[]),
          ]);
          const map = new Map<string, string>();
          allExams.forEach((item) =>
            map.set(item.id, item.category || "Tổng hợp")
          );
          const pts: SubjectHistoryPoint[] = allAttempts
            .filter((a) => (map.get(a.examId) || targetSubject) === targetSubject)
            .map((a) => ({
              id: a.id,
              label: a.examTitle,
              scorePct: a.score,
              earnedScore: a.earnedScore,
              maxScore: a.maxScore,
              submittedAt: a.submittedAt,
              isCurrent: a.id === att.id,
            }));
          if (active) setSubjectHistory(pts);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [attemptId, user, isAdmin]);

  if (loading) {
    return (
      <FprepLoader
        fullscreen
        subtext="Đang mở bài làm và phân tích kết quả cho bạn nè..."
      />
    );
  }

  if (!attempt || !exam) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-xl mx-auto shadow-soft">
        <FileCheck2 className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          Không tìm thấy bài làm
        </h1>
        <Link
          href="/chuc-nang/lich-su-lam-bai"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại Lịch sử làm bài
        </Link>
      </div>
    );
  }

  const maxScore = attempt.maxScore || exam.maxScore || 10;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/chuc-nang/lich-su-lam-bai"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Lịch sử làm bài</span>
        </Link>
        <span className="text-xs font-semibold text-slate-500">
          Nộp lúc {formatDateTime(attempt.submittedAt)}
        </span>
      </div>

      {/* Score Summary Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-9 text-center space-y-6 shadow-soft">
        <div
          className={cn(
            "w-18 h-18 rounded-3xl mx-auto flex items-center justify-center",
            attempt.passed
              ? "bg-emerald-100 text-emerald-600"
              : "bg-amber-100 text-amber-600"
          )}
        >
          <Trophy className="w-9 h-9" />
        </div>

        <div className="space-y-1.5">
          <span
            className={cn(
              "inline-block px-4 py-1 rounded-full text-xs font-extrabold",
              attempt.passed
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            )}
          >
            {attempt.passed ? "Đạt yêu cầu" : "Chưa đạt — Cần ôn thêm"}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {exam.title}
          </h1>
          <p className="text-sm font-semibold text-slate-500">
            {exam.category}
            {exam.examPeriod ? ` • ${exam.examPeriod}` : ""}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100">
            <p className="text-xs font-bold text-indigo-600 uppercase">
              Điểm đạt được
            </p>
            <p className="text-3xl font-extrabold text-indigo-700 mt-1">
              {formatScoreNumber(attempt.earnedScore ?? 0)}
              <span className="text-lg text-indigo-400">
                /{formatScoreNumber(maxScore)}
              </span>
            </p>
            <p className="text-xs font-bold text-indigo-500 mt-0.5">
              ({attempt.score}%)
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="text-xs font-bold text-emerald-600 uppercase">
              Câu đạt / đúng
            </p>
            <p className="text-3xl font-extrabold text-emerald-700 mt-1">
              {attempt.correctCount}/{attempt.totalQuestions}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <p className="text-xs font-bold text-slate-500 uppercase">
              Thời gian làm
            </p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1.5">
              {formatSeconds(attempt.timeSpentSeconds || 0)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href={`/exams/${exam.id}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Làm lại đề này</span>
          </Link>
        </div>
      </div>

      {/* Teacher Grade & Comment Banner (when teacher has finalized essay grading) */}
      {(attempt.gradingStatus === "graded" || attempt.teacherNote) && (
        <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 shadow-soft space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Giáo viên đã chấm xong bài tự luận
            </span>
            {attempt.gradedByAdmin && (
              <span className="text-xs font-bold text-emerald-800">
                Người chấm: {attempt.gradedByAdmin}
              </span>
            )}
          </div>
          {attempt.teacherNote && (
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line pt-1">
              <strong className="text-emerald-900">Lời phê của giáo viên: </strong>
              {attempt.teacherNote}
            </p>
          )}
        </div>
      )}

      {/* Format Mistake Analysis & Subject Progress Chart */}
      <ExamAnalyticsPanel
        exam={exam}
        attempt={attempt}
        subjectHistory={subjectHistory}
      />

      {/* Detailed Question-by-Question Review */}
      <div className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
          Xem lại chi tiết từng câu hỏi
        </h2>

        {exam.questions.map((q, idx) => {
          const qType: QuestionType = q.type || "multiple_choice";
          const qPoints = getQuestionPoints(exam, q.points);
          const ans = attempt.detailedAnswers?.[q.id];
          const essayGrade = attempt.essayGrades?.[q.id];

          let earnedForQ = 0;
          let statusRight = false;
          if (qType === "multiple_choice") {
            const picked = ans?.choiceIndex ?? attempt.answers?.[q.id];
            statusRight = picked === q.correctIndex;
            earnedForQ = statusRight ? qPoints : 0;
          } else if (qType === "true_false") {
            const tf = scoreTrueFalseEqual(q, ans?.tfAnswers, qPoints);
            earnedForQ = tf.earned;
            statusRight = tf.total > 0 && tf.matched === tf.total;
          } else if (qType === "short_answer") {
            statusRight = isShortRight(q, ans?.shortText);
            earnedForQ = statusRight ? qPoints : 0;
          } else if (qType === "essay") {
            earnedForQ = essayGrade?.score ?? 0;
            statusRight = earnedForQ >= qPoints * 0.5;
          }

          return (
            <div
              key={q.id}
              className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-soft"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="font-bold text-base sm:text-lg text-slate-900 leading-snug flex-1">
                  <span className="text-indigo-600 mr-2">Câu {idx + 1}:</span>
                  <LatexRenderer content={q.text} inline />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                    {formatScoreNumber(earnedForQ)}/{formatScoreNumber(qPoints)}đ
                  </span>
                  {statusRight ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      {qType === "essay" ? "Đạt" : "Đúng"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                      <XCircle className="w-4 h-4" />
                      Chưa đạt
                    </span>
                  )}
                </div>
              </div>

              {q.passage && (
                <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 text-sm text-slate-800 whitespace-pre-line">
                  <LatexRenderer content={q.passage} />
                </div>
              )}

              {qType === "multiple_choice" && (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isRightOpt = optIdx === q.correctIndex;
                    const picked = ans?.choiceIndex ?? attempt.answers?.[q.id];
                    const isUserOpt = optIdx === picked;
                    return (
                      <div
                        key={optIdx}
                        className={cn(
                          "px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3",
                          isRightOpt
                            ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-bold"
                            : isUserOpt && !isRightOpt
                            ? "bg-rose-50 border-rose-300 text-rose-900"
                            : "bg-slate-50/50 border-slate-200 text-slate-700"
                        )}
                      >
                        <span>
                          <strong className="mr-2">{LETTERS[optIdx]}.</strong>
                          <LatexRenderer content={opt} inline />
                        </span>
                        {isRightOpt && (
                          <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                            Đáp án đúng
                          </span>
                        )}
                        {isUserOpt && !isRightOpt && (
                          <span className="text-xs font-extrabold text-rose-700 shrink-0">
                            Bạn chọn
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {qType === "true_false" && (
                <div className="space-y-2">
                  {(q.statements || []).map((st) => {
                    const picked = ans?.tfAnswers?.[st.id];
                    const ok = picked === st.isCorrect;
                    return (
                      <div
                        key={st.id}
                        className={cn(
                          "px-4 py-3 rounded-xl border text-sm flex flex-wrap items-center justify-between gap-2",
                          ok
                            ? "bg-emerald-50/70 border-emerald-300 text-emerald-950"
                            : "bg-rose-50/60 border-rose-200 text-rose-950"
                        )}
                      >
                        <span>
                          <strong className="mr-1.5">{st.label})</strong>
                          <LatexRenderer content={st.statement} inline />
                        </span>
                        <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                          <span className="text-slate-500">
                            Bạn chọn:{" "}
                            {picked === undefined
                              ? "—"
                              : picked
                              ? "Đúng"
                              : "Sai"}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                            Đáp án: {st.isCorrect ? "Đúng" : "Sai"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {qType === "short_answer" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-xs font-bold text-slate-500 block">
                      Câu trả lời của bạn:
                    </span>
                    <strong className="text-slate-900 font-mono">
                      {ans?.shortText || "(Chưa nhập)"}
                    </strong>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <span className="text-xs font-bold text-emerald-700 block">
                      Đáp án chuẩn:
                    </span>
                    <strong className="text-emerald-900 font-mono">
                      {q.shortAnswerCorrect}
                    </strong>
                  </div>
                </div>
              )}

              {qType === "essay" && essayGrade && (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-50/90 to-indigo-50/50 border border-purple-200 space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-purple-950">
                      {essayGrade.gradedBy === "FPREP STUDY AI" ||
                      essayGrade.gradedBy === "FPREP AI" ||
                      (exam.category || "").toLowerCase().includes("văn")
                        ? "Nhận xét chi tiết — FPREP STUDY AI"
                        : "Nhận xét bài làm"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-xs font-extrabold">
                      {formatScoreNumber(essayGrade.score)}/
                      {formatScoreNumber(essayGrade.maxPoints)}đ
                    </span>
                  </div>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                    {essayGrade.feedback}
                  </p>
                  {essayGrade.rubricBreakdown && essayGrade.rubricBreakdown.length > 0 && (
                    <div className="rounded-xl border border-purple-200 bg-white overflow-hidden">
                      <div className="px-3.5 py-2 bg-purple-100/70 text-[11px] font-extrabold uppercase tracking-wider text-purple-900">
                        Bảng chấm chi tiết theo Barem điểm
                      </div>
                      <div className="divide-y divide-purple-100">
                        {essayGrade.rubricBreakdown.map((rb, rIdx) => (
                          <div
                            key={rIdx}
                            className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="space-y-0.5 flex-1">
                              <p className="font-bold text-slate-900">
                                {rb.criterion}
                              </p>
                              {rb.comment && (
                                <p className="text-slate-600 leading-relaxed">
                                  {rb.comment}
                                </p>
                              )}
                            </div>
                            <span className="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-800 border border-purple-200 font-extrabold shrink-0">
                              {formatScoreNumber(rb.earned)}/
                              {formatScoreNumber(rb.max)}đ
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {(essayGrade.strengths?.length > 0 ||
                    essayGrade.improvements?.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {essayGrade.strengths?.length > 0 && (
                        <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-1">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                            Ưu điểm nổi bật
                          </p>
                          <ul className="list-disc list-inside text-xs text-emerald-900 space-y-1">
                            {essayGrade.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {essayGrade.improvements?.length > 0 && (
                        <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                            Gợi ý cải thiện
                          </p>
                          <ul className="list-disc list-inside text-xs text-amber-900 space-y-1">
                            {essayGrade.improvements.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {qType === "essay" && (q.rubricGuide || q.sampleAnswer) && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs sm:text-sm space-y-3 text-slate-800 leading-relaxed">
                  {q.rubricGuide && (
                    <div className="space-y-1">
                      <strong className="block text-emerald-800 font-extrabold">
                        Hướng dẫn chấm (Barem):
                      </strong>
                      <div className="whitespace-pre-line">
                        <LatexRenderer content={q.rubricGuide} />
                      </div>
                    </div>
                  )}
                  {q.sampleAnswer && (
                    <div className="space-y-1 pt-2 border-t border-emerald-200/70">
                      <strong className="block text-emerald-800 font-extrabold">
                        Đáp án mẫu:
                      </strong>
                      <div className="whitespace-pre-line">
                        <LatexRenderer content={q.sampleAnswer} />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {q.explanation && (
                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-sm text-blue-950 space-y-1.5 leading-relaxed">
                  <strong className="block text-blue-800 font-extrabold">
                    Giải thích chi tiết:
                  </strong>
                  <div className="whitespace-pre-line">
                    <LatexRenderer content={q.explanation} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
