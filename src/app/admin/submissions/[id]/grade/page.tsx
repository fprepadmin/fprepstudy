"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Sparkles,
  Loader2,
  CheckCircle2,
  FileCheck2,
  User,
  Clock,
  Award,
  ExternalLink,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { FprepLoader } from "@/components/FprepLoader";
import { LatexRenderer } from "@/components/LatexRenderer";
import { useAuth } from "@/context/AuthContext";
import {
  getExamAttemptById,
  getExamById,
  updateExamAttemptGrade,
} from "@/lib/firestore-service";
import { formatScoreNumber } from "@/lib/constants";
import { formatDateTime, formatSeconds, cn } from "@/lib/utils";
import type {
  EssayGradeResult,
  Exam,
  ExamAttempt,
  ExamQuestion,
  QuestionType,
} from "@/types";

function getQuestionPoints(exam: Exam, questionPoints?: number): number {
  const maxScore = exam.maxScore || 10;
  if (exam.scoringMode === "custom") {
    return questionPoints && questionPoints > 0 ? questionPoints : 1;
  }
  const count = exam.questions.length || 1;
  return maxScore / count;
}

function normalizeShort(s: string): string {
  return s.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
}

function scoreObjectiveForAttempt(
  exam: Exam,
  attempt: ExamAttempt
): { earned: number; correctCount: number } {
  let earned = 0;
  let correctCount = 0;

  exam.questions.forEach((q) => {
    const t: QuestionType = q.type || "multiple_choice";
    if (t === "essay") return;
    const pts = getQuestionPoints(exam, q.points);
    const ans = attempt.detailedAnswers?.[q.id];

    if (t === "multiple_choice") {
      const picked = ans?.choiceIndex ?? attempt.answers?.[q.id];
      if (picked === q.correctIndex) {
        earned += pts;
        correctCount += 1;
      }
    } else if (t === "true_false") {
      const stmts = q.statements || [];
      if (stmts.length > 0) {
        let matched = 0;
        stmts.forEach((st) => {
          if (ans?.tfAnswers?.[st.id] === st.isCorrect) matched += 1;
        });
        earned += (matched / stmts.length) * pts;
        if (matched === stmts.length) correctCount += 1;
      }
    } else if (t === "short_answer") {
      const userText = ans?.shortText || "";
      const norm = normalizeShort(userText);
      const accepted = [
        q.shortAnswerCorrect || "",
        ...(q.shortAnswerAccepted || []),
      ]
        .map(normalizeShort)
        .filter(Boolean);
      if (norm && accepted.includes(norm)) {
        earned += pts;
        correctCount += 1;
      }
    }
  });

  return { earned, correctCount };
}

export default function AdminGradeSubmissionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const attemptId = params.id;
  const { profile, user } = useAuth();

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiGradingId, setAiGradingId] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  // Editable essay grades map
  const [grades, setGrades] = useState<Record<string, EssayGradeResult>>({});
  const [teacherNote, setTeacherNote] = useState("");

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
        setTeacherNote(att.teacherNote || "");

        const ex = await getExamById(att.examId);
        if (!active) return;
        setExam(ex);

        if (ex) {
          const initialGrades: Record<string, EssayGradeResult> = {};
          ex.questions
            .filter((q) => q.type === "essay")
            .forEach((q) => {
              const maxPts = getQuestionPoints(ex, q.points);
              const existing = att.essayGrades?.[q.id];
              initialGrades[q.id] = existing || {
                score: 0,
                maxPoints: maxPts,
                feedback: "",
                strengths: [],
                improvements: [],
                gradedBy: "FPREP Rubric",
              };
            });
          setGrades(initialGrades);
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
  }, [attemptId]);

  const essayQuestions = useMemo(
    () => (exam?.questions || []).filter((q) => q.type === "essay"),
    [exam]
  );

  const objectiveStats = useMemo(() => {
    if (!exam || !attempt) return { earned: 0, correctCount: 0 };
    return scoreObjectiveForAttempt(exam, attempt);
  }, [exam, attempt]);

  const totalPreview = useMemo(() => {
    if (!exam || !attempt) {
      return { earnedScore: 0, maxScore: 10, scorePct: 0, correctCount: 0, passed: false };
    }
    const maxScore = attempt.maxScore || exam.maxScore || 10;
    let essayEarned = 0;
    let essayCorrect = 0;
    essayQuestions.forEach((q) => {
      const g = grades[q.id];
      const maxPts = getQuestionPoints(exam, q.points);
      if (g) {
        essayEarned += Math.min(maxPts, Math.max(0, Number(g.score) || 0));
        if (g.score >= maxPts * 0.5) essayCorrect += 1;
      }
    });
    const earnedScore = Number(
      Math.min(maxScore, objectiveStats.earned + essayEarned).toFixed(2)
    );
    const scorePct =
      maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 0;
    const passed = scorePct >= (exam.passScore || 50);
    return {
      earnedScore,
      maxScore,
      scorePct,
      correctCount: objectiveStats.correctCount + essayCorrect,
      passed,
    };
  }, [exam, attempt, essayQuestions, grades, objectiveStats]);

  const handleRegradeWithAI = async (q: ExamQuestion) => {
    if (!exam || !attempt) return;
    setAiGradingId(q.id);
    try {
      const maxPts = getQuestionPoints(exam, q.points);
      const ans = attempt.detailedAnswers?.[q.id];
      const res = await fetch("/api/grade-essay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: q.text,
          subject: exam.category,
          passageTitle: q.passageTitle,
          passage: q.passage,
          rubricGuide: q.rubricGuide,
          sampleAnswer: q.sampleAnswer,
          maxPoints: maxPts,
          studentText: ans?.essayText || "",
          imageUrl: ans?.essayImageUrl || "",
          subParts: q.subParts,
          subAnswers: ans?.essaySubAnswers,
        }),
      });
      if (res.ok) {
        const aiGrade = (await res.json()) as EssayGradeResult;
        setGrades((prev) => ({ ...prev, [q.id]: aiGrade }));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Chấm AI thất bại");
    } finally {
      setAiGradingId(null);
    }
  };

  const handleSaveFinalGrade = async () => {
    if (!attempt || !exam) return;
    setSaving(true);
    try {
      await updateExamAttemptGrade(attempt.id, {
        essayGrades: grades,
        earnedScore: totalPreview.earnedScore,
        score: totalPreview.scorePct,
        correctCount: totalPreview.correctCount,
        passed: totalPreview.passed,
        gradingStatus: "graded",
        teacherNote: teacherNote.trim() || undefined,
        gradedAt: Date.now(),
        gradedByAdmin:
          profile?.displayName || user?.displayName || user?.email || "Giáo viên",
        studentSeenGrade: false,
      });
      setSavedOk(true);
      setTimeout(() => {
        router.push("/admin/submissions");
      }, 900);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu điểm chấm thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminGuard>
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        {loading ? (
          <FprepLoader fullscreen subtext="Đang mở bài nộp tự luận để chấm..." />
        ) : !attempt || !exam ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
            <FileCheck2 className="w-12 h-12 text-slate-300 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">
              Không tìm thấy bài nộp
            </h1>
            <Link
              href="/admin/submissions"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại Quản lý nộp bài
            </Link>
          </div>
        ) : (
          <>
            {/* Sticky Grading Topbar */}
            <div className="sticky top-16 lg:top-[72px] z-20 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 px-5 py-3.5 shadow-soft flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Link
                  href="/admin/submissions"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại</span>
                </Link>
                <div className="min-w-0">
                  <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                    Chấm bài tự luận — {attempt.userName}
                  </h1>
                  <p className="text-xs font-semibold text-slate-500 truncate">
                    {exam.title} · Tổng điểm mới:{" "}
                    <strong className="text-indigo-700">
                      {formatScoreNumber(totalPreview.earnedScore)}/
                      {formatScoreNumber(totalPreview.maxScore)}đ ({totalPreview.scorePct}%)
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveFinalGrade}
                className="shine inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-xs sm:text-sm shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : savedOk ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {saving
                    ? "Đang lưu..."
                    : savedOk
                    ? "Đã chấm & gửi thông báo!"
                    : "Hoàn tất chấm & Báo học sinh"}
                </span>
              </button>
            </div>

            {/* Student & Exam Info Strip */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-soft grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Học viên
                </span>
                <p className="font-extrabold text-slate-900">{attempt.userName}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Nộp lúc
                </span>
                <p className="font-bold text-slate-700 text-xs">
                  {formatDateTime(attempt.submittedAt)} ({formatSeconds(attempt.timeSpentSeconds)})
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold uppercase text-slate-400">
                  Điểm trắc nghiệm
                </span>
                <p className="font-extrabold text-emerald-700">
                  {formatScoreNumber(objectiveStats.earned)} điểm
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Tổng điểm dự kiến
                </span>
                <p className="font-extrabold text-indigo-700 text-lg">
                  {formatScoreNumber(totalPreview.earnedScore)}/
                  {formatScoreNumber(totalPreview.maxScore)}đ
                </p>
              </div>
            </div>

            {/* Essay Questions Grading Cards */}
            {essayQuestions.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Đề thi này không có câu hỏi tự luận nào.
              </div>
            ) : (
              <div className="space-y-5">
                {essayQuestions.map((q, idx) => {
                  const maxPts = getQuestionPoints(exam, q.points);
                  const ans = attempt.detailedAnswers?.[q.id];
                  const grade = grades[q.id] || {
                    score: 0,
                    maxPoints: maxPts,
                    feedback: "",
                    strengths: [],
                    improvements: [],
                    gradedBy: "FPREP Rubric" as const,
                  };

                  return (
                    <div
                      key={q.id}
                      className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <span className="px-3 py-1 rounded-xl bg-purple-600 text-white font-extrabold text-xs">
                            Tự luận #{idx + 1}
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold">
                            Tối đa {formatScoreNumber(maxPts)} điểm
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={aiGradingId === q.id}
                          onClick={() => handleRegradeWithAI(q)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {aiGradingId === q.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {aiGradingId === q.id
                              ? "Groq AI đang chấm..."
                              : "Gợi ý chấm bằng Groq AI"}
                          </span>
                        </button>
                      </div>

                      {/* Prompt & Passage */}
                      <div className="space-y-2.5">
                        {q.passage && (
                          <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 text-xs sm:text-sm text-slate-800 max-h-48 overflow-y-auto whitespace-pre-line">
                            <LatexRenderer content={q.passage} />
                          </div>
                        )}
                        <div className="font-bold text-base text-slate-900 whitespace-pre-line">
                          <LatexRenderer content={q.text} />
                        </div>
                      </div>

                      {/* 2-Column: Student Answer (Left) vs Teacher Rubric & Grading Controls (Right) */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* Left: Student's Submission */}
                        <div className="lg:col-span-7 space-y-3">
                          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                              Bài làm của học sinh
                            </p>

                            {q.subParts && q.subParts.length > 0 ? (
                              <div className="space-y-3">
                                {q.subParts.map((sp) => {
                                  const subAns = ans?.essaySubAnswers?.[sp.id];
                                  return (
                                    <div
                                      key={sp.id}
                                      className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5"
                                    >
                                      <p className="text-xs font-extrabold text-purple-800">
                                        Ý {sp.label}) ({formatScoreNumber(sp.points)}đ):{" "}
                                        <span className="font-semibold text-slate-700">
                                          <LatexRenderer content={sp.prompt} inline />
                                        </span>
                                      </p>
                                      <p className="text-sm text-slate-900 whitespace-pre-line">
                                        {subAns?.text || "(Không nhập văn bản)"}
                                      </p>
                                      {subAns?.imageUrl && (
                                        <a
                                          href={subAns.imageUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block"
                                        >
                                          {/* eslint-disable-next-line @next/next/no-img-element */}
                                          <img
                                            src={subAns.imageUrl}
                                            alt={`Ảnh ý ${sp.label}`}
                                            className="max-h-56 rounded-lg border border-slate-200 mt-1"
                                          />
                                        </a>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-sm text-slate-900 whitespace-pre-line leading-relaxed">
                                {ans?.essayText?.trim() ||
                                  "(Học sinh không nhập văn bản)"}
                              </p>
                            )}

                            {ans?.essayImageUrl && (
                              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                                <a
                                  href={ans.essayImageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Mở ảnh bài viết tay kích thước đầy đủ
                                </a>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={ans.essayImageUrl}
                                  alt="Ảnh bài viết tay"
                                  className="max-h-80 rounded-xl border border-slate-200 bg-white"
                                />
                              </div>
                            )}
                          </div>

                          {(q.rubricGuide || q.sampleAnswer) && (
                            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs sm:text-sm space-y-3 text-slate-800 leading-relaxed">
                              {q.rubricGuide && (
                                <div className="space-y-1">
                                  <strong className="block text-emerald-800 font-extrabold">
                                    Barem điểm:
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
                        </div>

                        {/* Right: Teacher Score & Feedback Form */}
                        <div className="lg:col-span-5 space-y-3.5 p-4 rounded-2xl bg-purple-50/50 border border-purple-200">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-900">
                              Điểm chấm (tối đa {formatScoreNumber(maxPts)}đ)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                step="0.25"
                                min={0}
                                max={maxPts}
                                value={grade.score}
                                onChange={(e) =>
                                  setGrades((prev) => ({
                                    ...prev,
                                    [q.id]: {
                                      ...grade,
                                      score: Math.min(
                                        maxPts,
                                        Math.max(0, Number(e.target.value) || 0)
                                      ),
                                    },
                                  }))
                                }
                                className="w-28 px-4 py-2.5 rounded-xl bg-white border-2 border-purple-300 text-lg font-extrabold text-purple-900 text-center focus:outline-none focus:border-indigo-500"
                              />
                              <span className="text-sm font-bold text-purple-700">
                                / {formatScoreNumber(maxPts)} điểm
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-purple-900">
                              Nhận xét chi tiết cho câu này
                            </label>
                            <textarea
                              rows={5}
                              value={grade.feedback}
                              onChange={(e) =>
                                setGrades((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    ...grade,
                                    feedback: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Nhập nhận xét chi tiết cho học sinh..."
                              className="w-full p-3 rounded-xl bg-white border border-purple-200 text-sm text-slate-900 leading-relaxed focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          {grade.rubricBreakdown &&
                            grade.rubricBreakdown.length > 0 && (
                              <div className="rounded-xl border border-purple-200 bg-white overflow-hidden">
                                <div className="px-3 py-1.5 bg-purple-100/70 text-[10px] font-extrabold uppercase text-purple-900">
                                  Chi tiết gợi ý từ AI theo Barem
                                </div>
                                <div className="divide-y divide-purple-100 text-xs">
                                  {grade.rubricBreakdown.map((rb, rIdx) => (
                                    <div
                                      key={rIdx}
                                      className="px-3 py-2 flex items-start justify-between gap-2"
                                    >
                                      <span className="text-slate-700">
                                        <strong>
                                          <LatexRenderer content={rb.criterion} inline />:
                                        </strong>{" "}
                                        <LatexRenderer content={rb.comment} inline />
                                      </span>
                                      <span className="font-extrabold text-purple-800 shrink-0">
                                        {rb.earned}/{rb.max}đ
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Overall Teacher Comment */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-soft space-y-3">
              <label className="block text-sm font-extrabold text-slate-900">
                Lời phê chung của Giáo viên (hiển thị trong thông báo kết quả của học sinh)
              </label>
              <textarea
                rows={3}
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="VD: Bài làm trình bày rất cẩn thận, lập luận tốt. Chú ý bổ sung thêm dẫn chứng ở câu nghị luận..."
                className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </>
        )}
      </div>
    </AdminGuard>
  );
}
