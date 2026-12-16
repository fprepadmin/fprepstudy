"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Flag,
  Zap,
  Lock,
  Send,
  FileCheck2,
  Award,
  CalendarDays,
  Upload,
  Loader2,
  Sparkles,
  Trash2,
  LogOut,
  LayoutGrid,
  X,
} from "lucide-react";
import {
  getExamById,
  getCourseById,
  getEnrollment,
  listExams,
  listLessonsByCourse,
  listUserExamAttempts,
  markLessonCompleted,
  saveExamAttempt,
} from "@/lib/firestore-service";
import { uploadToCloudinary, optimizeImageUrl } from "@/lib/cloudinary";
import { useAuth } from "@/context/AuthContext";
import { ShareButton } from "@/components/ShareButton";
import { LatexRenderer } from "@/components/LatexRenderer";
import { FprepLoader } from "@/components/FprepLoader";
import { QuizizzReviewMode } from "@/components/QuizizzReviewMode";
import {
  ExamAnalyticsPanel,
  type SubjectHistoryPoint,
} from "@/components/ExamAnalyticsPanel";
import { formatDuration, formatSeconds, formatDateTime, cn } from "@/lib/utils";
import { getSubjectMeta, formatScoreNumber } from "@/lib/constants";
import {
  buildExamAttemptSummaryMap,
  readGuestExamAttempts,
  type ExamAttemptSummary,
} from "@/lib/exam-stats";
import type {
  Course,
  DetailedQuestionAnswer,
  EssayGradeResult,
  Exam,
  ExamAttempt,
  ExamQuestion,
  QuestionType,
} from "@/types";

type ExamPhase = "intro" | "taking" | "quizizz" | "result";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function getQuestionPoints(exam: Exam, questionPoints?: number): number {
  const maxScore = exam.maxScore || 10;
  if (exam.scoringMode === "custom") {
    return questionPoints && questionPoints > 0 ? questionPoints : 1;
  }
  const count = exam.questions.length || 1;
  return maxScore / count;
}

function getExamMaxScore(exam: Exam): number {
  if (exam.scoringMode === "custom") {
    const sum = exam.questions.reduce(
      (acc, q) => acc + (q.points && q.points > 0 ? q.points : 1),
      0
    );
    return sum > 0 ? sum : exam.maxScore || 10;
  }
  return exam.maxScore || 10;
}

function normalizeShortAnswer(s: string): string {
  return s.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
}

function scoreTrueFalse(
  q: ExamQuestion,
  tfAnswers: Record<string, boolean> | undefined,
  maxPts: number
): { earned: number; matched: number; total: number } {
  const stmts = q.statements || [];
  const total = stmts.length;
  if (total === 0) return { earned: 0, matched: 0, total: 0 };

  let matched = 0;
  stmts.forEach((st) => {
    if (tfAnswers && tfAnswers[st.id] === st.isCorrect) {
      matched += 1;
    }
  });

  // Chia đều điểm mặc định cho từng mệnh đề Đúng/Sai
  return { earned: (matched / total) * maxPts, matched, total };
}

function isShortAnswerCorrect(q: ExamQuestion, userText?: string): boolean {
  if (!userText || !userText.trim()) return false;
  const normUser = normalizeShortAnswer(userText);
  const accepted = [
    q.shortAnswerCorrect || "",
    ...(q.shortAnswerAccepted || []),
  ]
    .map(normalizeShortAnswer)
    .filter(Boolean);
  return accepted.includes(normUser);
}

function isQuestionAnswered(
  q: ExamQuestion,
  ans?: DetailedQuestionAnswer
): boolean {
  if (!ans) return false;
  const qType: QuestionType = q.type || "multiple_choice";
  if (qType === "multiple_choice") return ans.choiceIndex !== undefined;
  if (qType === "true_false") {
    return Object.keys(ans.tfAnswers || {}).length > 0;
  }
  if (qType === "short_answer") return Boolean(ans.shortText?.trim());
  if (qType === "essay") {
    const hasSub = Object.values(ans.essaySubAnswers || {}).some(
      (sa) => Boolean(sa?.text?.trim() || sa?.imageUrl?.trim())
    );
    return Boolean(ans.essayText?.trim() || ans.essayImageUrl?.trim() || hasSub);
  }
  return false;
}

const WRITING_SECTION_BREAK_RE =
  /(phần\s*(?:ii|2)\b|làm\s*văn\b|phần\s*viết\b|viết\s+(?:đoạn|bài)\s+văn|nghị\s*luận\s+(?:xã\s*hội|văn\s*học))/i;

/**
 * Resolves the shared reading passage (Ngữ liệu) for question at `idx`.
 * In Phần I (Đọc hiểu), Câu 2..N automatically inherit Câu 1's passage
 * until a new passage or Phần II (Viết / Nghị luận) begins.
 */
function resolveQuestionPassage(
  questions: ExamQuestion[],
  idx: number
): { passage?: string; passageTitle?: string; passageAuthor?: string } {
  const cur = questions[idx];
  if (!cur) return {};
  if (cur.passage?.trim()) {
    return {
      passage: cur.passage,
      passageTitle: cur.passageTitle,
      passageAuthor: cur.passageAuthor,
    };
  }
  const curMarker = `${cur.exerciseInstruction || ""} ${cur.text || ""}`;
  if (WRITING_SECTION_BREAK_RE.test(curMarker)) {
    return {};
  }
  for (let i = idx - 1; i >= 0; i--) {
    const prev = questions[i];
    if (prev.passage?.trim()) {
      return {
        passage: prev.passage,
        passageTitle: prev.passageTitle,
        passageAuthor: prev.passageAuthor,
      };
    }
    const prevMarker = `${prev.exerciseInstruction || ""} ${prev.text || ""}`;
    if (WRITING_SECTION_BREAK_RE.test(prevMarker)) {
      return {};
    }
  }
  return {};
}

function getTypeLabel(type?: QuestionType): { label: string; cls: string } {
  if (type === "true_false") {
    return {
      label: "Trắc nghiệm Đúng / Sai",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (type === "short_answer") {
    return {
      label: "Trả lời ngắn",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  if (type === "essay") {
    return {
      label: "Tự luận",
      cls: "bg-purple-50 text-purple-700 border-purple-200",
    };
  }
  return {
    label: "Trắc nghiệm 4 phương án",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  };
}

export function ExamPlayerClient({ examId }: { examId: string }) {
  const searchParams = useSearchParams();
  const lockedMode =
    searchParams.get("mode") === "quizizz" ? "quizizz" : "exam";
  const urlCourseId = searchParams.get("courseId") || "";
  const urlLessonId = searchParams.get("lessonId") || "";
  const { user, profile, isAdmin } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [parentCourse, setParentCourse] = useState<Course | null>(null);
  const [hasCourseEnrollment, setHasCourseEnrollment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<ExamPhase>("intro");
  const [subjectHistory, setSubjectHistory] = useState<SubjectHistoryPoint[]>(
    []
  );

  // Taking state
  const [detailedAnswers, setDetailedAnswers] = useState<
    Record<string, DetailedQuestionAnswer>
  >({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImageFor, setUploadingImageFor] = useState<string | null>(
    null
  );
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Result state
  const [result, setResult] = useState<ExamAttempt | null>(null);
  const [examSummary, setExamSummary] = useState<ExamAttemptSummary | null>(null);

  const submittedRef = useRef(false);

  // Load user's previous attempts for this exam (best & latest scores)
  useEffect(() => {
    let active = true;
    async function loadSummary() {
      try {
        const allAttempts = user
          ? await listUserExamAttempts(user.uid)
          : readGuestExamAttempts();
        const summary = buildExamAttemptSummaryMap(allAttempts).get(examId) || null;
        if (active) setExamSummary(summary);
      } catch {
        if (active) setExamSummary(null);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, [examId, user, result]);

  useEffect(() => {
    getExamById(examId)
      .then(async (data) => {
        setExam(data);
        const resolvedCourseId = data?.courseId || urlCourseId;
        if (resolvedCourseId) {
          try {
            const c = await getCourseById(resolvedCourseId);
            setParentCourse(c);
          } catch {
            setParentCourse(null);
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [examId, urlCourseId]);

  useEffect(() => {
    let active = true;
    if (!user || !parentCourse?.requireAccessCode) {
      setHasCourseEnrollment(false);
      return;
    }
    getEnrollment(user.uid, parentCourse.id)
      .then((enr) => {
        if (active) setHasCourseEnrollment(Boolean(enr));
      })
      .catch(() => {
        if (active) setHasCourseEnrollment(false);
      });
    return () => {
      active = false;
    };
  }, [user, parentCourse?.id, parentCourse?.requireAccessCode]);

  const autoCompleteCourseLesson = useCallback(async () => {
    if (!user || !exam) return;
    const targetCourseId = urlCourseId || exam.courseId;
    if (!targetCourseId) return;
    try {
      const courseLessons = await listLessonsByCourse(targetCourseId);
      const targetLessonId =
        urlLessonId ||
        exam.lessonId ||
        courseLessons.find((l) => l.examId === exam.id)?.id;
      if (!targetLessonId) return;
      await markLessonCompleted(
        user.uid,
        targetCourseId,
        targetLessonId,
        courseLessons.length
      );
    } catch (err) {
      console.warn("Auto-complete course lesson after exam failed:", err);
    }
  }, [user, exam, urlCourseId, urlLessonId]);

  // Build subject history chart points when result is ready
  useEffect(() => {
    if (phase !== "result" || !result || !exam) return;
    let active = true;
    async function loadHistory() {
      const targetSubject = exam!.category || "Tổng hợp";
      const points: SubjectHistoryPoint[] = [];

      if (user) {
        try {
          const [attempts, allExams] = await Promise.all([
            listUserExamAttempts(user.uid).catch(() => [] as ExamAttempt[]),
            listExams(!isAdmin).catch(() => [] as Exam[]),
          ]);
          const examSubjectMap = new Map<string, string>();
          allExams.forEach((ex) =>
            examSubjectMap.set(ex.id, ex.category || "Tổng hợp")
          );
          attempts
            .filter(
              (a) =>
                (examSubjectMap.get(a.examId) || targetSubject) ===
                targetSubject
            )
            .forEach((a) => {
              points.push({
                id: a.id,
                label: a.examTitle,
                scorePct: a.score,
                earnedScore: a.earnedScore,
                maxScore: a.maxScore,
                submittedAt: a.submittedAt,
                isCurrent: a.id === result!.id,
              });
            });
        } catch {
          // fallback to current result
        }
      }

      if (!points.some((p) => p.id === result!.id)) {
        points.push({
          id: result!.id,
          label: result!.examTitle,
          scorePct: result!.score,
          earnedScore: result!.earnedScore,
          maxScore: result!.maxScore,
          submittedAt: result!.submittedAt,
          isCurrent: true,
        });
      }

      if (active) setSubjectHistory(points);
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, [phase, result, exam, user]);

  const updateAnswer = (
    questionId: string,
    patch: Partial<DetailedQuestionAnswer>
  ) => {
    setDetailedAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || {}),
        ...patch,
      },
    }));
  };

  const handleUploadEssayImage = async (
    questionId: string,
    file: File,
    subPartId?: string
  ) => {
    const uploadKey = subPartId ? `${questionId}__${subPartId}` : questionId;
    setUploadingImageFor(uploadKey);
    try {
      const res = await uploadToCloudinary(file, "fprep-study/essays");
      if (subPartId) {
        setDetailedAnswers((prev) => {
          const cur = prev[questionId] || {};
          const prevSubs = cur.essaySubAnswers || {};
          return {
            ...prev,
            [questionId]: {
              ...cur,
              essaySubAnswers: {
                ...prevSubs,
                [subPartId]: {
                  ...(prevSubs[subPartId] || {}),
                  imageUrl: res.url,
                },
              },
            },
          };
        });
      } else {
        updateAnswer(questionId, { essayImageUrl: res.url });
      }
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Tải ảnh bài làm lên Cloudinary thất bại."
      );
    } finally {
      setUploadingImageFor(null);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (!exam || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);

    const totalQuestions = exam.questions.length;
    const maxScore = getExamMaxScore(exam);
    let correctCount = 0;
    let earnedScoreRaw = 0;

    const legacyMcAnswers: Record<string, number> = {};
    const essayGrades: Record<string, EssayGradeResult> = {};

    // Grade all essay questions via FPREP STUDY AI in small batches (2 at a time) for reliability
    const essayQuestions = exam.questions.filter((q) => q.type === "essay");
    if (essayQuestions.length > 0) {
      const gradeOneEssay = async (q: (typeof essayQuestions)[number]) => {
        const qIndex = exam.questions.findIndex((item) => item.id === q.id);
        const sharedPassage = resolveQuestionPassage(exam.questions, qIndex);
        const maxPts = getQuestionPoints(exam, q.points);
        const ans = detailedAnswers[q.id];
        const payload = JSON.stringify({
          questionText: q.text,
          subject: exam.category,
          passageTitle: sharedPassage.passageTitle,
          passage: sharedPassage.passage,
          rubricGuide: q.rubricGuide,
          sampleAnswer: q.sampleAnswer,
          maxPoints: maxPts,
          studentText: ans?.essayText || "",
          imageUrl: ans?.essayImageUrl || "",
          subParts: q.subParts,
          subAnswers: ans?.essaySubAnswers,
        });

        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch("/api/grade-essay", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: payload,
            });
            if (res.ok) {
              const grade = (await res.json()) as EssayGradeResult;
              essayGrades[q.id] = grade;
              return;
            }
          } catch (err) {
            if (attempt === 1) {
              console.error("Failed to grade essay:", err);
            }
          }
        }
      };

      const batchSize = 2;
      for (let i = 0; i < essayQuestions.length; i += batchSize) {
        const chunk = essayQuestions.slice(i, i + batchSize);
        await Promise.all(chunk.map(gradeOneEssay));
      }
    }

    // Tally total earned score across all 4 formats
    exam.questions.forEach((q) => {
      const qType: QuestionType = q.type || "multiple_choice";
      const maxPts = getQuestionPoints(exam, q.points);
      const ans = detailedAnswers[q.id];

      if (qType === "multiple_choice") {
        if (ans?.choiceIndex !== undefined) {
          legacyMcAnswers[q.id] = ans.choiceIndex;
        }
        if (ans?.choiceIndex === q.correctIndex) {
          correctCount += 1;
          earnedScoreRaw += maxPts;
        }
      } else if (qType === "true_false") {
        const tf = scoreTrueFalse(q, ans?.tfAnswers, maxPts);
        earnedScoreRaw += tf.earned;
        if (tf.total > 0 && tf.matched === tf.total) {
          correctCount += 1;
        }
      } else if (qType === "short_answer") {
        if (isShortAnswerCorrect(q, ans?.shortText)) {
          correctCount += 1;
          earnedScoreRaw += maxPts;
        }
      } else if (qType === "essay") {
        const g = essayGrades[q.id];
        if (g) {
          earnedScoreRaw += g.score;
          if (g.score >= maxPts * 0.5) {
            correctCount += 1;
          }
        }
      }
    });

    const earnedScore = Number(
      Math.min(maxScore, earnedScoreRaw).toFixed(2)
    );
    const score =
      maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 0;
    const timeSpentSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAt) / 1000)
    );
    const passed = score >= (exam.passScore || 50);

    const isLiteratureExam = (exam.category || "")
      .toLowerCase()
      .includes("văn");

    const attemptData: Omit<ExamAttempt, "id"> = {
      examId: exam.id,
      examTitle: exam.title,
      userId: user?.uid || "guest",
      userName: profile?.displayName || user?.displayName || "Khách",
      answers: legacyMcAnswers,
      detailedAnswers,
      essayGrades:
        Object.keys(essayGrades).length > 0 ? essayGrades : undefined,
      score,
      earnedScore,
      maxScore: Number(maxScore.toFixed(2)),
      correctCount,
      totalQuestions,
      timeSpentSeconds,
      passed,
      submittedAt: Date.now(),
      hasEssay: essayQuestions.length > 0,
      gradingStatus:
        essayQuestions.length === 0
          ? "auto"
          : isLiteratureExam
          ? "graded"
          : "pending_review",
      studentSeenGrade: essayQuestions.length === 0 || isLiteratureExam,
    };

    let attemptId = `local_${Date.now()}`;
    if (user) {
      try {
        attemptId = await saveExamAttempt(attemptData);
      } catch (err) {
        console.error("Failed to save attempt to Firestore:", err);
      }
      // Auto-tick the associated lesson in the course / exam_prep upon submission
      autoCompleteCourseLesson().catch(() => {});
    } else if (typeof window !== "undefined") {
      try {
        const key = "fprep_guest_attempts";
        const prev = JSON.parse(localStorage.getItem(key) || "[]");
        prev.unshift({ id: attemptId, ...attemptData });
        localStorage.setItem(key, JSON.stringify(prev.slice(0, 20)));
      } catch {
        // Ignore storage errors
      }
    }

    setResult({ id: attemptId, ...attemptData });
    setPhase("result");
    setSubmitting(false);
  }, [exam, detailedAnswers, startedAt, user, profile, autoCompleteCourseLesson]);

  // Countdown Timer
  useEffect(() => {
    if (phase !== "taking" || remainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, remainingSeconds, handleSubmit]);

  // Keyboard navigation during Focus Mode (ArrowLeft / ArrowRight + 1-4 for MC)
  useEffect(() => {
    if (phase !== "taking" || !exam) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(exam.questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const activeQ = exam.questions[currentIdx];
        if (activeQ && (activeQ.type || "multiple_choice") === "multiple_choice") {
          const optIdx = Number(e.key) - 1;
          if (optIdx < activeQ.options.length) {
            setDetailedAnswers((prev) => ({
              ...prev,
              [activeQ.id]: {
                ...(prev[activeQ.id] || {}),
                choiceIndex: optIdx,
              },
            }));
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, exam, currentIdx]);

  const startExam = () => {
    if (!exam) return;
    submittedRef.current = false;
    setDetailedAnswers({});
    setFlagged({});
    setCurrentIdx(0);
    setResult(null);
    setStartedAt(Date.now());
    setRemainingSeconds((exam.durationMinutes || 30) * 60);
    setPhase("taking");
  };

  if (loading) {
    return (
      <FprepLoader
        fullscreen
        subtext="Đang tải đề thi và công thức cho bạn nè..."
      />
    );
  }

  if (!exam) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
        <FileCheck2 className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Không tìm thấy đề thi</h1>
        <Link
          href="/chuc-nang/luyen-de"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách đề thi
        </Link>
      </div>
    );
  }

  // Strict login & access-code gate: if exam belongs to a code-required or login-required course
  const requiresCourseCode = Boolean(parentCourse?.requireAccessCode);
  const requiresCourseLogin = Boolean(
    parentCourse && !parentCourse.allowGuestAccess
  );
  const canTake = requiresCourseCode
    ? Boolean(isAdmin || (user && hasCourseEnrollment))
    : requiresCourseLogin
    ? Boolean(user || isAdmin)
    : Boolean(exam.allowGuestAccess || user || isAdmin);
  const subjectMeta = getSubjectMeta(exam.category);
  const maxScore = getExamMaxScore(exam);
  const passPoints = (maxScore * (exam.passScore || 50)) / 100;

  // ==========================================
  // INTRO VIEW
  // ==========================================
  if (phase === "intro") {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/chuc-nang/luyen-de"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-emerald-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Tất cả đề thi</span>
          </Link>
          <ShareButton title={exam.title} text={exam.description} />
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-soft">
          {exam.thumbnailUrl && (
            <div className="p-5 sm:p-6 pb-0">
              <div className="aspect-video w-full rounded-2xl bg-slate-100 overflow-hidden border border-slate-200/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={optimizeImageUrl(exam.thumbnailUrl, { width: 1080, height: 608, crop: "fill" })}
                  alt={exam.title}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          <div className="p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${subjectMeta.badgeClass}`}
              >
                {exam.category || "Tổng hợp"}
              </span>
              {exam.examPeriod && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                  <CalendarDays className="w-3.5 h-3.5" />
                  {exam.examPeriod}
                </span>
              )}
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                {exam.isStandalone ? "Đề thi ngoài" : "Đề gắn bài học"}
              </span>
              {exam.allowGuestAccess && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  <Zap className="w-3.5 h-3.5" />
                  Làm ngay không cần đăng nhập
                </span>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {exam.title}
              </h1>
              {exam.description && (
                <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                  {exam.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <HelpCircle className="w-4 h-4 text-emerald-600" />
                  <span>Số câu hỏi</span>
                </div>
                <p className="text-xl font-extrabold text-slate-900">
                  {exam.questions?.length || 0} câu
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <span>Thời gian</span>
                </div>
                <p className="text-xl font-extrabold text-slate-900">
                  {formatDuration(exam.durationMinutes)}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>Thang điểm</span>
                </div>
                <p className="text-xl font-extrabold text-slate-900">
                  {formatScoreNumber(maxScore)} điểm
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  {exam.scoringMode === "custom" ? "Điểm riêng từng câu" : "Chia đều mỗi câu"}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Mức đạt</span>
                </div>
                <p className="text-xl font-extrabold text-slate-900">
                  ≥ {formatScoreNumber(passPoints)}đ
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  ({exam.passScore || 50}%)
                </p>
              </div>
            </div>

            {examSummary && (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-50/80 via-white to-amber-50/80 border border-indigo-200/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Thành tích của bạn ({examSummary.attemptCount} lần làm)
                    </span>
                  </div>
                  {!examSummary.latestAttempt.id.startsWith("local_") && (
                    <Link
                      href={`/my-attempts/${examSummary.latestAttempt.id}`}
                      className="text-xs font-extrabold text-indigo-600 hover:text-indigo-800"
                    >
                      Xem lại lần gần nhất →
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/80 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-amber-700">
                        Điểm cao nhất
                      </p>
                      <p className="text-lg font-extrabold text-amber-950">
                        {formatScoreNumber(examSummary.bestEarnedScore)}/
                        {formatScoreNumber(examSummary.bestMaxScore)}đ{" "}
                        <span className="text-xs font-bold text-amber-700">
                          ({examSummary.bestPercent}%)
                        </span>
                      </p>
                    </div>
                    {!examSummary.bestAttempt.id.startsWith("local_") && (
                      <Link
                        href={`/my-attempts/${examSummary.bestAttempt.id}`}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-amber-800 hover:bg-amber-100 shrink-0"
                      >
                        Xem bài
                      </Link>
                    )}
                  </div>
                  <div className="p-3.5 rounded-xl bg-indigo-50/90 border border-indigo-200/80 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-indigo-700">
                        Lần gần nhất
                      </p>
                      <p className="text-lg font-extrabold text-indigo-950">
                        {formatScoreNumber(examSummary.latestEarnedScore)}/
                        {formatScoreNumber(examSummary.latestMaxScore)}đ{" "}
                        <span className="text-xs font-bold text-indigo-700">
                          ({examSummary.latestPercent}%)
                        </span>
                      </p>
                      {examSummary.latestSubmittedAt > 0 && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateTime(examSummary.latestSubmittedAt)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {exam.questions.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-800 font-semibold">
                Đề thi này chưa có câu hỏi nào. Vui lòng quay lại sau!
              </div>
            ) : canTake ? (
              (() => {
                const quizizzCount = exam.questions.filter(
                  (item) => (item.type || "multiple_choice") !== "essay"
                ).length;
                const isQuizizz = lockedMode === "quizizz" && quizizzCount > 0;
                return (
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {isQuizizz ? (
                      <button
                        type="button"
                        onClick={() => setPhase("quizizz")}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-extrabold text-sm sm:text-base hover:brightness-110 shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                      >
                        <Sparkles className="w-5 h-5" />
                        <span>
                          Bắt đầu ôn tập Quizizz ({quizizzCount} câu)
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startExam}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-sm sm:text-base hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
                      >
                        <Zap className="w-5 h-5" />
                        <span>Bắt đầu làm đề thi</span>
                      </button>
                    )}

                    <ShareButton title={exam.title} size="lg" />
                  </div>
                );
              })()
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Lock className="w-6 h-6 text-slate-400 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-900">
                      {requiresCourseCode
                        ? "Đề thi thuộc khoá học cần mã kích hoạt"
                        : "Đề thi này yêu cầu đăng nhập"}
                    </p>
                    <p className="text-sm text-slate-600">
                      {requiresCourseCode
                        ? "Hãy kích hoạt khoá học bằng mã trước khi bắt đầu làm đề này."
                        : "Đăng nhập nhanh với Google để bắt đầu làm bài và lưu điểm."}
                    </p>
                  </div>
                </div>
                {requiresCourseCode && parentCourse ? (
                  <Link
                    href={`/courses/${parentCourse.id}`}
                    className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-amber-600 text-white font-bold text-sm hover:bg-amber-700 shrink-0"
                  >
                    Nhập mã kích hoạt khoá
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shrink-0"
                  >
                    Đăng nhập Google
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // QUIZIZZ REVIEW MODE (3 AUTO-GRADABLE FORMATS, INSTANT FEEDBACK)
  // ==========================================
  if (phase === "quizizz") {
    return (
      <QuizizzReviewMode
        exam={exam}
        onExit={() => setPhase("intro")}
        onComplete={autoCompleteCourseLesson}
      />
    );
  }

  // ==========================================
  // TAKING EXAM VIEW — FOCUS MODE (FULLSCREEN, ZERO-SCROLL DESKTOP)
  // ==========================================
  if (phase === "taking") {
    const q = exam.questions[currentIdx];
    const qType: QuestionType = q.type || "multiple_choice";
    const qPoints = getQuestionPoints(exam, q.points);
    const qAnswer = detailedAnswers[q.id] || {};
    const typeInfo = getTypeLabel(qType);
    const answeredCount = exam.questions.filter((item) =>
      isQuestionAnswered(item, detailedAnswers[item.id])
    ).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const progressPct = Math.round(
      (answeredCount / Math.max(1, exam.questions.length)) * 100
    );
    const isLowTime = remainingSeconds < 60;
    const useTwoColOptions =
      qType === "multiple_choice" &&
      q.options.every((o) => (o || "").length <= 90);

    const handleConfirmSubmit = () => {
      if (
        answeredCount < exam.questions.length &&
        !window.confirm(
          `Bạn mới làm ${answeredCount}/${exam.questions.length} câu. Bạn chắc chắn muốn nộp bài?`
        )
      ) {
        return;
      }
      handleSubmit();
    };

    const handleExitFocus = () => {
      if (
        window.confirm(
          "Bạn muốn thoát khỏi chế độ làm bài? Tiến độ hiện tại sẽ không được lưu."
        )
      ) {
        setPhase("intro");
      }
    };

    return (
      <div className="fixed inset-0 z-50 bg-[#f3f5fb] flex flex-col h-screen w-screen overflow-hidden">
        {/* Ultra-Clean Minimal Focus Top Bar (No Sidebar, No Distractions) */}
        <header className="h-14 sm:h-[60px] shrink-0 bg-white border-b border-slate-200/80 px-3 sm:px-6 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={handleExitFocus}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
              title="Thoát phòng thi"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Thoát</span>
            </button>

            <span className="h-5 w-px bg-slate-200 hidden sm:block shrink-0" />

            <div className="min-w-0">
              <h1 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                {exam.title}
              </h1>
              <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                <span>
                  Đã làm <strong className="text-indigo-600">{answeredCount}</strong>/{exam.questions.length}
                </span>
                <span className="hidden sm:inline">•</span>
                <span className="hidden sm:inline">
                  Thang {formatScoreNumber(maxScore)}đ
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Mobile Palette Button */}
            <button
              type="button"
              onClick={() => setMobilePaletteOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>
                {currentIdx + 1}/{exam.questions.length}
              </span>
            </button>

            {/* Countdown Timer */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-extrabold text-sm sm:text-base tabular-nums border",
                isLowTime
                  ? "bg-rose-50 border-rose-200 text-rose-700 animate-pulse"
                  : "bg-indigo-50/80 border-indigo-200/70 text-indigo-700"
              )}
            >
              <Clock className="w-4 h-4" />
              <span>{formatSeconds(remainingSeconds)}</span>
            </div>

            {/* Submit Button */}
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmSubmit}
              className="shine inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-xs sm:text-sm hover:brightness-105 shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">Đang chấm...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Nộp bài</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Thin Visual Progress Line */}
        <div className="h-1 w-full bg-slate-200/70 shrink-0">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Full-Viewport Zero-Scroll Workspace */}
        <div className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto p-3 sm:p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          {/* LEFT: Main Question Workspace (Fixed Header + Scrollable Body + Fixed Footer) */}
          <div className="lg:col-span-9 flex flex-col min-h-0 bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
            {/* Compact Question Meta Header */}
            <div className="shrink-0 px-5 sm:px-7 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3.5 py-1 rounded-xl bg-indigo-600 text-white font-extrabold text-xs sm:text-sm shadow-xs">
                  Câu {currentIdx + 1} / {exam.questions.length}
                </span>
                <span
                  className={`px-3 py-1 rounded-xl border text-xs font-bold ${typeInfo.cls}`}
                >
                  {typeInfo.label}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-800 font-extrabold text-xs">
                  {formatScoreNumber(qPoints)} điểm
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                }
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer",
                  flagged[q.id]
                    ? "bg-amber-50 border-amber-300 text-amber-700"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                )}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{flagged[q.id] ? "Đã đánh dấu" : "Đánh dấu"}</span>
              </button>
            </div>

            {/* Inner Question Body (Persistent Split-Screen Reading Passage across Phần I) */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 sm:py-6">
              {(() => {
                const resolvedPassage = resolveQuestionPassage(
                  exam.questions,
                  currentIdx
                );
                const isLitSplit = Boolean(resolvedPassage.passage?.trim());
                const isLiteratureTaking = (exam.category || "")
                  .toLowerCase()
                  .includes("văn");
                const essayWordCount = (qAnswer.essayText || "")
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean).length;
                const essayParagraphCount = (qAnswer.essayText || "")
                  .split(/\n+/)
                  .filter((p) => p.trim().length > 0).length;

                return (
                  <div
                    className={cn(
                      isLitSplit
                        ? "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                        : "space-y-5"
                    )}
                  >
                    {/* Left Column in Split Mode: Persistent Shared Reading Passage (Ngữ liệu) */}
                    {isLitSplit && resolvedPassage.passage && (
                      <div className="lg:col-span-5 lg:sticky lg:top-0 p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-amber-50/80 to-orange-50/40 border border-amber-200/90 space-y-3 max-h-[62vh] overflow-y-auto shadow-xs">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/70">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                            Ngữ liệu đọc hiểu
                          </span>
                          {resolvedPassage.passageAuthor && (
                            <span className="text-[11px] italic font-semibold text-amber-700">
                              {resolvedPassage.passageAuthor}
                            </span>
                          )}
                        </div>
                        {resolvedPassage.passageTitle && (
                          <p className="text-base font-extrabold text-amber-950 text-center">
                            {resolvedPassage.passageTitle}
                          </p>
                        )}
                        <div className="text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                          <LatexRenderer content={resolvedPassage.passage} />
                        </div>
                      </div>
                    )}

                    {/* Main / Right Column */}
                    <div className={cn(isLitSplit ? "lg:col-span-7 space-y-5" : "space-y-5")}>
                      <div className="space-y-3.5">
                        {q.exerciseInstruction && (
                          <div className="px-4 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs sm:text-sm italic font-semibold text-indigo-900">
                            <LatexRenderer content={q.exerciseInstruction} />
                          </div>
                        )}

                        {!isLitSplit && q.passage && (
                          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2 max-h-60 overflow-y-auto">
                            {q.passageTitle && (
                              <p className="text-sm sm:text-base font-extrabold text-amber-950 text-center">
                                {q.passageTitle}
                              </p>
                            )}
                            <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                              <LatexRenderer content={q.passage} />
                            </div>
                            {q.passageAuthor && (
                              <p className="text-xs italic font-semibold text-slate-500 text-right pt-1">
                                — {q.passageAuthor}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="text-base sm:text-lg lg:text-[19px] font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                          <LatexRenderer content={q.text} />
                        </div>

                        {q.orderedSentences && q.orderedSentences.length > 0 && (
                          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                            {q.orderedSentences.map((item, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-start gap-2.5 text-sm sm:text-base text-slate-800 leading-relaxed"
                              >
                                <span className="font-extrabold text-indigo-700 shrink-0">
                                  {item.label}.
                                </span>
                                <span>
                                  <LatexRenderer content={item.text} inline />
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {q.imageUrl && (
                          <div className="rounded-2xl overflow-hidden border border-slate-200 max-w-lg bg-slate-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={q.imageUrl}
                              alt={`Hình câu ${currentIdx + 1}`}
                              className="max-h-64 w-auto mx-auto object-contain"
                            />
                          </div>
                        )}
                      </div>

              {/* FORMAT 1: MULTIPLE CHOICE (SMART 2x2 GRID SO ALL 4 OPTIONS FIT IN 1 SCREEN!) */}
              {qType === "multiple_choice" && (
                <div
                  className={cn(
                    "grid gap-3",
                    useTwoColOptions ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                  )}
                >
                  {q.options.map((opt, optIdx) => {
                    const selected = qAnswer.choiceIndex === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          updateAnswer(q.id, { choiceIndex: optIdx })
                        }
                        className={cn(
                          "group w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all cursor-pointer",
                          selected
                            ? "border-indigo-600 bg-indigo-50/80 shadow-sm ring-2 ring-indigo-500/15"
                            : "border-slate-200/90 bg-white hover:border-indigo-300 hover:bg-slate-50/80"
                        )}
                      >
                        <span
                          className={cn(
                            "w-9 h-9 rounded-xl font-extrabold text-sm flex items-center justify-center shrink-0 transition-colors",
                            selected
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "bg-slate-100 text-slate-700 group-hover:bg-indigo-100 group-hover:text-indigo-700"
                          )}
                        >
                          {LETTERS[optIdx] || optIdx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-semibold text-slate-800 leading-snug flex-1">
                          <LatexRenderer content={opt} inline />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* FORMAT 2: TRUE / FALSE */}
              {qType === "true_false" && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500">
                    Chọn <strong>Đúng</strong> hoặc <strong>Sai</strong> cho từng mệnh đề (chia đều điểm cho mỗi mệnh đề đúng):
                  </p>
                  {(q.statements || []).map((st) => {
                    const picked = qAnswer.tfAnswers?.[st.id];
                    return (
                      <div
                        key={st.id}
                        className="p-3.5 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 flex-1">
                          <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                            {st.label})
                          </span>
                          <p className="text-sm sm:text-[15px] font-medium text-slate-900 pt-0.5">
                            <LatexRenderer content={st.statement} inline />
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateAnswer(q.id, {
                                tfAnswers: {
                                  ...(qAnswer.tfAnswers || {}),
                                  [st.id]: true,
                                },
                              })
                            }
                            className={cn(
                              "px-4 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all cursor-pointer",
                              picked === true
                                ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                                : "bg-white border-slate-200 text-slate-600 hover:border-emerald-300"
                            )}
                          >
                            Đúng
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAnswer(q.id, {
                                tfAnswers: {
                                  ...(qAnswer.tfAnswers || {}),
                                  [st.id]: false,
                                },
                              })
                            }
                            className={cn(
                              "px-4 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all cursor-pointer",
                              picked === false
                                ? "bg-rose-500 border-rose-500 text-white shadow-xs"
                                : "bg-white border-slate-200 text-slate-600 hover:border-rose-300"
                            )}
                          >
                            Sai
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* FORMAT 3: SHORT ANSWER */}
              {qType === "short_answer" && (
                <div className="p-5 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-2.5 max-w-xl">
                  <label className="block text-sm font-extrabold text-amber-950">
                    Nhập câu trả lời ngắn của bạn:
                  </label>
                  <input
                    type="text"
                    value={qAnswer.shortText || ""}
                    onChange={(e) =>
                      updateAnswer(q.id, { shortText: e.target.value })
                    }
                    placeholder="VD: 4/3 hoặc 12.5..."
                    className="w-full px-5 py-3.5 rounded-2xl border-2 border-amber-300 bg-white text-lg font-extrabold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                  <p className="text-xs text-slate-500">
                    Hệ thống tự động chấp nhận dấu chấm (.) hoặc dấu phẩy (,) cho số thập phân.
                  </p>
                </div>
              )}

              {/* FORMAT 4: ESSAY (CLEAN, MINIMALIST WRITING PAD — NO AI/GRADING BANNERS) */}
              {qType === "essay" && (
                <div className="space-y-3">
                  {q.subParts && q.subParts.length > 0 ? (
                    <div className="space-y-3.5">
                      {q.subParts.map((sp) => {
                        const subAns = qAnswer.essaySubAnswers?.[sp.id] || {};
                        const subUploadKey = `${q.id}__${sp.id}`;
                        return (
                          <div
                            key={sp.id}
                            className="p-4 rounded-2xl border border-purple-200/80 bg-purple-50/20 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 flex-1">
                                <span className="px-2.5 py-0.5 rounded-lg bg-purple-600 text-white text-xs font-extrabold shrink-0">
                                  {sp.label})
                                </span>
                                <div className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                                  <LatexRenderer content={sp.prompt} inline />
                                </div>
                              </div>
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold shrink-0">
                                {formatScoreNumber(sp.points)} điểm
                              </span>
                            </div>

                            <textarea
                              rows={3}
                              value={subAns.text || ""}
                              onChange={(e) =>
                                updateAnswer(q.id, {
                                  essaySubAnswers: {
                                    ...(qAnswer.essaySubAnswers || {}),
                                    [sp.id]: {
                                      ...subAns,
                                      text: e.target.value,
                                    },
                                  },
                                })
                              }
                              placeholder={`Nhập bài làm ý ${sp.label}) tại đây...`}
                              className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 leading-relaxed focus:outline-none focus:border-indigo-500"
                            />

                            {!isLiteratureTaking && (
                              <>
                                <div className="flex flex-wrap items-center gap-3">
                                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-indigo-700 border border-indigo-200 font-bold text-xs hover:bg-indigo-50 transition-colors cursor-pointer">
                                    {uploadingImageFor === subUploadKey ? (
                                      <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>Đang tải ảnh...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Upload className="w-3.5 h-3.5" />
                                        <span>Tải ảnh ý {sp.label})</span>
                                      </>
                                    )}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={uploadingImageFor === subUploadKey}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file)
                                          handleUploadEssayImage(q.id, file, sp.id);
                                        e.target.value = "";
                                      }}
                                      className="hidden"
                                    />
                                  </label>
                                  {subAns.imageUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAnswer(q.id, {
                                          essaySubAnswers: {
                                            ...(qAnswer.essaySubAnswers || {}),
                                            [sp.id]: {
                                              ...subAns,
                                              imageUrl: undefined,
                                            },
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Xóa ảnh ý {sp.label})
                                    </button>
                                  )}
                                </div>

                                {subAns.imageUrl && (
                                  <div className="rounded-xl overflow-hidden border border-slate-200 max-w-sm bg-white">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={subAns.imageUrl}
                                      alt={`Ảnh bài làm ý ${sp.label}`}
                                      className="w-full h-auto max-h-48 object-contain"
                                    />
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <textarea
                        rows={7}
                        value={qAnswer.essayText || ""}
                        onChange={(e) =>
                          updateAnswer(q.id, { essayText: e.target.value })
                        }
                        placeholder="Nhập nội dung bài làm của bạn tại đây..."
                        className="w-full p-4 rounded-2xl border-2 border-slate-200 bg-white text-sm sm:text-base text-slate-900 leading-relaxed focus:outline-none focus:border-indigo-500"
                      />
                      <div className="flex justify-end text-[11px] font-semibold text-slate-400 tabular-nums px-1">
                        {essayWordCount} từ · {essayParagraphCount} đoạn
                      </div>
                    </div>
                  )}

                  {/* Upload handwritten photo (whole question — disabled for Ngữ văn) */}
                  {!isLiteratureTaking && (
                    <>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs sm:text-sm hover:bg-indigo-100 transition-colors cursor-pointer">
                          {uploadingImageFor === q.id ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Đang tải ảnh lên...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              <span>
                                {q.subParts?.length
                                  ? "Hoặc tải 1 ảnh bài làm chung cho cả câu"
                                  : "Tải ảnh bài làm viết tay"}
                              </span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingImageFor === q.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadEssayImage(q.id, file);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>

                        {qAnswer.essayImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAnswer(q.id, { essayImageUrl: undefined })
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Xóa ảnh đã tải
                          </button>
                        )}
                      </div>

                      {qAnswer.essayImageUrl && (
                        <div className="rounded-2xl overflow-hidden border border-slate-200 max-w-md bg-slate-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={qAnswer.essayImageUrl}
                            alt="Ảnh bài làm viết tay"
                            className="w-full h-auto max-h-56 object-contain"
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Fixed Bottom Prev / Next Bar (Zero Scroll Needed!) */}
            <div className="shrink-0 px-5 sm:px-7 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-xs sm:text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Câu trước</span>
              </button>

              <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                <span>Phím ← → chuyển câu</span>
                {qType === "multiple_choice" && <span>· Phím 1–4 chọn đáp án</span>}
              </span>

              {currentIdx < exam.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) =>
                      Math.min(exam.questions.length - 1, i + 1)
                    )
                  }
                  className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs sm:text-sm hover:bg-indigo-700 shadow-xs cursor-pointer"
                >
                  <span>Câu tiếp theo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmSubmit}
                  className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold text-xs sm:text-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {submitting ? "Đang chấm bài..." : "Hoàn thành & Nộp bài"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* RIGHT: Desktop Question Navigator Sidebar (Fixed 100vh Panel) */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col min-h-0 bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
            <div className="shrink-0 px-5 py-4 border-b border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  Bảng câu hỏi
                </h3>
                <span className="text-xs font-extrabold text-indigo-600">
                  {progressPct}%
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                  Đã làm ({answeredCount})
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                  Đánh dấu ({flaggedCount})
                </span>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <div className="grid grid-cols-5 gap-2">
                {exam.questions.map((item, idx) => {
                  const answered = isQuestionAnswered(
                    item,
                    detailedAnswers[item.id]
                  );
                  const isCurrent = idx === currentIdx;
                  const isFlagged = flagged[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={cn(
                        "h-10 rounded-xl font-bold text-xs relative transition-all cursor-pointer border",
                        isCurrent
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm scale-[1.03]"
                          : answered
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      {idx + 1}
                      {isFlagged && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 p-4 border-t border-slate-100 bg-slate-50/60">
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSubmit}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Nộp bài ({answeredCount}/{exam.questions.length})</span>
              </button>
            </div>
          </aside>
        </div>

        {/* Mobile Question Palette Slide-Over Drawer */}
        {mobilePaletteOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end">
            <div className="w-80 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-slate-900">
                  Bảng câu hỏi ({answeredCount}/{exam.questions.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setMobilePaletteOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-5 gap-2">
                  {exam.questions.map((item, idx) => {
                    const answered = isQuestionAnswered(
                      item,
                      detailedAnswers[item.id]
                    );
                    const isCurrent = idx === currentIdx;
                    const isFlagged = flagged[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCurrentIdx(idx);
                          setMobilePaletteOpen(false);
                        }}
                        className={cn(
                          "h-10 rounded-xl font-bold text-xs relative transition-all cursor-pointer border",
                          isCurrent
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : answered
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        )}
                      >
                        {idx + 1}
                        {isFlagged && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Submitting / Grading Cute Overlay */}
        {submitting && (
          <div className="fixed inset-0 z-[60] bg-white/90 backdrop-blur-md flex items-center justify-center p-6">
            <FprepLoader
              fullscreen
              message="FPREP đang chấm bài cho bạn nè, chờ xíu nhaaa ✨"
              subtext="Hệ thống đang tổng hợp điểm số và nhận xét chi tiết từng câu..."
            />
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // RESULT & DETAILED REVIEW VIEW (ALL 4 FORMATS)
  // ==========================================
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-10 text-center space-y-6 shadow-soft">
        <div
          className={cn(
            "w-20 h-20 rounded-3xl mx-auto flex items-center justify-center",
            result?.passed
              ? "bg-emerald-100 text-emerald-600"
              : "bg-amber-100 text-amber-600"
          )}
        >
          <Trophy className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <span
            className={cn(
              "inline-block px-4 py-1.5 rounded-full text-sm font-extrabold",
              result?.passed
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            )}
          >
            {result?.passed
              ? "Chúc mừng! Bạn đã đạt yêu cầu"
              : "Cần cố gắng thêm nhé!"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {exam.title}
          </h1>
          {exam.examPeriod && (
            <p className="text-sm font-semibold text-slate-500">
              {exam.category} • {exam.examPeriod}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-100">
            <p className="text-xs font-bold text-indigo-600 uppercase">
              Điểm đạt được
            </p>
            <p className="text-3xl font-extrabold text-indigo-700 mt-1">
              {formatScoreNumber(result?.earnedScore ?? 0)}
              <span className="text-lg text-indigo-400">
                /{formatScoreNumber(result?.maxScore ?? maxScore)}
              </span>
            </p>
            <p className="text-xs font-bold text-indigo-500 mt-0.5">
              ({result?.score ?? 0}%)
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-100">
            <p className="text-xs font-bold text-emerald-600 uppercase">
              Câu đạt / đúng
            </p>
            <p className="text-3xl font-extrabold text-emerald-700 mt-1">
              {result?.correctCount ?? 0}/{result?.totalQuestions ?? 0}
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <p className="text-xs font-bold text-slate-500 uppercase">
              Thời gian làm
            </p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1.5">
              {formatSeconds(result?.timeSpentSeconds || 0)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={startExam}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Làm lại đề này</span>
          </button>
          <Link
            href="/chuc-nang/luyen-de"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200"
          >
            <span>Đề thi khác</span>
          </Link>
          <ShareButton title={exam.title} size="md" />
        </div>
      </div>

      {/* Format Mistake Analysis & Subject Progress Chart */}
      {result && (
        <ExamAnalyticsPanel
          exam={exam}
          attempt={result}
          subjectHistory={subjectHistory}
        />
      )}

      {/* Detailed Answer Review */}
      <div className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          Xem lại chi tiết bài làm
        </h2>

        {exam.questions.map((q, idx) => {
          const qType: QuestionType = q.type || "multiple_choice";
          const qPoints = getQuestionPoints(exam, q.points);
          const ans = result?.detailedAnswers?.[q.id];
          const essayGrade = result?.essayGrades?.[q.id];

          let earnedForQ = 0;
          let statusRight = false;
          if (qType === "multiple_choice") {
            statusRight = ans?.choiceIndex === q.correctIndex;
            earnedForQ = statusRight ? qPoints : 0;
          } else if (qType === "true_false") {
            const tf = scoreTrueFalse(q, ans?.tfAnswers, qPoints);
            earnedForQ = tf.earned;
            statusRight = tf.total > 0 && tf.matched === tf.total;
          } else if (qType === "short_answer") {
            statusRight = isShortAnswerCorrect(q, ans?.shortText);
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

              {q.exerciseInstruction && (
                <div className="px-3.5 py-2 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs italic font-semibold text-indigo-900">
                  <LatexRenderer content={q.exerciseInstruction} />
                </div>
              )}

              {q.passage && (
                <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
                  {q.passageTitle && (
                    <p className="text-sm font-extrabold text-amber-950 text-center">
                      {q.passageTitle}
                    </p>
                  )}
                  <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    <LatexRenderer content={q.passage} />
                  </div>
                  {q.passageAuthor && (
                    <p className="text-xs italic font-semibold text-slate-500 text-right">
                      — {q.passageAuthor}
                    </p>
                  )}
                </div>
              )}

              {q.orderedSentences && q.orderedSentences.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  {q.orderedSentences.map((item, sIdx) => (
                    <div
                      key={sIdx}
                      className="flex items-start gap-2 text-xs sm:text-sm text-slate-800"
                    >
                      <span className="font-extrabold text-indigo-700 shrink-0">
                        {item.label}.
                      </span>
                      <span>
                        <LatexRenderer content={item.text} inline />
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* MC Review */}
              {qType === "multiple_choice" && (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isRightOpt = optIdx === q.correctIndex;
                    const isUserOpt = optIdx === ans?.choiceIndex;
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

              {/* True/False Review */}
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

              {/* Short Answer Review */}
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

              {/* Essay Review + FPREP Study Grade */}
              {qType === "essay" && (
                <div className="space-y-3">
                  {q.subParts && q.subParts.length > 0 && (
                    <div className="space-y-2.5">
                      {q.subParts.map((sp) => {
                        const subAns = ans?.essaySubAnswers?.[sp.id];
                        const spGrade = essayGrade?.subPartGrades?.[sp.id];
                        return (
                          <div
                            key={sp.id}
                            className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-2 flex-1">
                                <span className="px-2 py-0.5 rounded-lg bg-purple-600 text-white text-xs font-extrabold shrink-0">
                                  {sp.label})
                                </span>
                                <div className="text-sm font-bold text-slate-900">
                                  <LatexRenderer content={sp.prompt} inline />
                                </div>
                              </div>
                              <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-extrabold shrink-0">
                                {formatScoreNumber(spGrade?.score ?? 0)}/
                                {formatScoreNumber(sp.points)}đ
                              </span>
                            </div>

                            {subAns?.text && (
                              <p className="text-sm text-slate-800 whitespace-pre-line bg-white p-3 rounded-xl border border-slate-200">
                                {subAns.text}
                              </p>
                            )}
                            {subAns?.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={subAns.imageUrl}
                                alt={`Bài làm ý ${sp.label}`}
                                className="max-h-56 rounded-xl border border-slate-200"
                              />
                            )}
                            {spGrade?.feedback && (
                              <p className="text-xs font-semibold text-purple-800">
                                Nhận xét: {spGrade.feedback}
                              </p>
                            )}
                            {(sp.rubricGuide || sp.sampleAnswer) && (
                              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1 text-slate-800">
                                {sp.rubricGuide && (
                                  <div className="whitespace-pre-line">
                                    <strong className="text-emerald-800">Barem: </strong>
                                    <LatexRenderer content={sp.rubricGuide} inline />
                                  </div>
                                )}
                                {sp.sampleAnswer && (
                                  <div className="whitespace-pre-line">
                                    <strong className="text-emerald-800">Đáp án mẫu: </strong>
                                    <LatexRenderer content={sp.sampleAnswer} inline />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(ans?.essayText || ans?.essayImageUrl) && (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <p className="text-xs font-bold uppercase text-slate-500">
                        Bài làm của bạn:
                      </p>
                      {ans.essayText && (
                        <p className="text-sm text-slate-800 whitespace-pre-line">
                          {ans.essayText}
                        </p>
                      )}
                      {ans.essayImageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ans.essayImageUrl}
                          alt="Bài làm viết tay"
                          className="max-h-64 rounded-xl border border-slate-200"
                        />
                      )}
                    </div>
                  )}

                  {essayGrade && (
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-50/90 to-indigo-50/50 border border-purple-200 space-y-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-purple-950">
                          {essayGrade.gradedBy === "FPREP STUDY AI" ||
                          essayGrade.gradedBy === "FPREP AI"
                            ? "Nhận xét chi tiết — FPREP STUDY AI"
                            : "Nhận xét bài làm (Barem tự động)"}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-xs font-extrabold">
                          {formatScoreNumber(essayGrade.score)}/
                          {formatScoreNumber(essayGrade.maxPoints)}đ
                        </span>
                      </div>
                      <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                        {essayGrade.feedback}
                      </p>

                      {/* Detailed Rubric Breakdown Table (Từng tiêu chí Barem điểm) */}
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
                      {(essayGrade.strengths.length > 0 ||
                        essayGrade.improvements.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {essayGrade.strengths.length > 0 && (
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
                          {essayGrade.improvements.length > 0 && (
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

                  {(q.rubricGuide || q.sampleAnswer) && (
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
                </div>
              )}

              {q.explanation && (
                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-sm text-blue-950">
                  <strong className="block text-blue-800 mb-1">
                    Giải thích:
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
