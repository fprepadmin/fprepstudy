"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Loader2,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Sparkles,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  SlidersHorizontal,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { CloudinaryUploadField } from "@/components/CloudinaryUploadField";
import { LatexRenderer } from "@/components/LatexRenderer";
import { SubjectIcon } from "@/components/SubjectIcon";
import { useAuth } from "@/context/AuthContext";
import {
  getExamById,
  createExam,
  updateExam,
  listCourses,
} from "@/lib/firestore-service";
import { uploadToCloudinary } from "@/lib/cloudinary";
import {
  SUBJECT_NAMES,
  EXAM_PERIODS,
  SCORE_SCALE_PRESETS,
  formatScoreNumber,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  Course,
  EssaySubPart,
  ExamQuestion,
  QuestionType,
  ScoringMode,
  TrueFalseStatement,
} from "@/types";

const LETTERS = ["A", "B", "C", "D"];
const SUB_LABELS = ["a", "b", "c", "d", "e", "f"];

function makeDefaultStatements(): TrueFalseStatement[] {
  return ["a", "b", "c", "d"].map((label, i) => ({
    id: `st_${Date.now()}_${i}`,
    label,
    statement: "",
    isCorrect: i % 2 === 0,
  }));
}

function makeBlankQuestion(defaultPoints = 0.25): ExamQuestion {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: "multiple_choice",
    text: "",
    imageUrl: "",
    options: ["", "", "", ""],
    correctIndex: 0,
    statements: makeDefaultStatements(),
    shortAnswerCorrect: "",
    shortAnswerAccepted: [],
    rubricGuide: "",
    sampleAnswer: "",
    subParts: [],
    explanation: "",
    points: defaultPoints,
  };
}

export default function AdminExamEditPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const examId = String(params?.id || "");
  const isNew = examId === "new";

  const [loading, setLoading] = useState(!isNew);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);

  // Exam metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [category, setCategory] = useState("Toán học");
  const [examPeriod, setExamPeriod] = useState("Giữa kì 1");
  const [customPeriod, setCustomPeriod] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [maxScore, setMaxScore] = useState(10);
  const [scoringMode, setScoringMode] = useState<ScoringMode>("custom");
  const [passScore, setPassScore] = useState(50);
  const [courseId, setCourseId] = useState("");
  const [isStandalone, setIsStandalone] = useState(true);
  const [allowGuestAccess, setAllowGuestAccess] = useState(true);
  const [isPublished, setIsPublished] = useState(true);

  // Questions
  const [questions, setQuestions] = useState<ExamQuestion[]>(() => [
    makeBlankQuestion(0.25),
  ]);
  const [previewMap, setPreviewMap] = useState<Record<string, boolean>>({});
  const [passageOpenMap, setPassageOpenMap] = useState<Record<string, boolean>>(
    {}
  );
  const [uploadingQId, setUploadingQId] = useState<string | null>(null);
  const [metaCollapsed, setMetaCollapsed] = useState(false);

  useEffect(() => {
    listCourses(false)
      .then(setCourses)
      .catch(console.error);

    if (isNew) {
      setLoading(false);
      return;
    }

    setLoading(true);
    getExamById(examId)
      .then((exam) => {
        if (!exam) {
          setNotFound(true);
          return;
        }
        const isPresetPeriod =
          !exam.examPeriod || EXAM_PERIODS.includes(exam.examPeriod);
        setTitle(exam.title || "");
        setDescription(exam.description || "");
        setThumbnailUrl(exam.thumbnailUrl || "");
        setCategory(exam.category || "Toán học");
        setExamPeriod(
          isPresetPeriod ? exam.examPeriod || "Ôn tập chuyên đề" : "__custom__"
        );
        setCustomPeriod(isPresetPeriod ? "" : exam.examPeriod || "");
        setDurationMinutes(exam.durationMinutes || 45);
        setMaxScore(exam.maxScore || 10);
        setScoringMode(exam.scoringMode || "custom");
        setPassScore(exam.passScore ?? 50);
        setCourseId(exam.courseId || "");
        setIsStandalone(Boolean(exam.isStandalone));
        setAllowGuestAccess(Boolean(exam.allowGuestAccess));
        setIsPublished(Boolean(exam.isPublished));

        const defaultPerQ =
          exam.questions && exam.questions.length > 0
            ? Number(((exam.maxScore || 10) / exam.questions.length).toFixed(2))
            : 1;

        const loadedQs =
          exam.questions && exam.questions.length > 0
            ? exam.questions.map((q) => {
                const subSum =
                  q.subParts && q.subParts.length > 0
                    ? Number(
                        q.subParts
                          .reduce((s, p) => s + (Number(p.points) || 0), 0)
                          .toFixed(2)
                      )
                    : 0;
                return {
                  ...q,
                  type: q.type || "multiple_choice",
                  options:
                    q.options && q.options.length >= 2
                      ? q.options
                      : ["", "", "", ""],
                  statements:
                    q.statements && q.statements.length > 0
                      ? q.statements
                      : makeDefaultStatements(),
                  subParts: q.subParts || [],
                  points:
                    q.points !== undefined && q.points > 0
                      ? q.points
                      : subSum > 0
                      ? subSum
                      : defaultPerQ,
                };
              })
            : [makeBlankQuestion(0.25)];

        setQuestions(loadedQs);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [examId, isNew]);

  // Helpers to update questions & subParts
  const updateQuestion = (idx: number, patch: Partial<ExamQuestion>) => {
    setQuestions((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const setQuestionPoints = (idx: number, pts: number) => {
    setScoringMode("custom");
    updateQuestion(idx, { points: pts });
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) => {
      const next = [...prev];
      const opts = [...next[qIdx].options];
      opts[optIdx] = val;
      next[qIdx] = { ...next[qIdx], options: opts };
      return next;
    });
  };

  const addQuestion = (type: QuestionType = "multiple_choice") => {
    const defaultPts =
      type === "multiple_choice"
        ? 0.25
        : type === "true_false"
        ? 1
        : type === "short_answer"
        ? 0.5
        : 1;
    setQuestions((prev) => [
      ...prev,
      { ...makeBlankQuestion(defaultPts), type },
    ]);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const addEssaySubPart = (qIdx: number) => {
    setScoringMode("custom");
    setQuestions((prev) => {
      const next = [...prev];
      const cur = next[qIdx];
      const existing = cur.subParts || [];
      const newPart: EssaySubPart = {
        id: `sp_${Date.now()}_${existing.length}`,
        label: SUB_LABELS[existing.length] || String(existing.length + 1),
        prompt: "",
        points: 0.5,
        rubricGuide: "",
        sampleAnswer: "",
      };
      const updatedParts = [...existing, newPart];
      const newSum = Number(
        updatedParts.reduce((s, p) => s + (Number(p.points) || 0), 0).toFixed(2)
      );
      next[qIdx] = { ...cur, subParts: updatedParts, points: newSum };
      return next;
    });
  };

  const updateEssaySubPart = (
    qIdx: number,
    spIdx: number,
    patch: Partial<EssaySubPart>
  ) => {
    setScoringMode("custom");
    setQuestions((prev) => {
      const next = [...prev];
      const cur = next[qIdx];
      const parts = [...(cur.subParts || [])];
      parts[spIdx] = { ...parts[spIdx], ...patch };
      const newSum = Number(
        parts.reduce((s, p) => s + (Number(p.points) || 0), 0).toFixed(2)
      );
      next[qIdx] = { ...cur, subParts: parts, points: newSum };
      return next;
    });
  };

  const removeEssaySubPart = (qIdx: number, spIdx: number) => {
    setQuestions((prev) => {
      const next = [...prev];
      const cur = next[qIdx];
      const parts = (cur.subParts || []).filter((_, i) => i !== spIdx);
      const newSum =
        parts.length > 0
          ? Number(
              parts.reduce((s, p) => s + (Number(p.points) || 0), 0).toFixed(2)
            )
          : cur.points || 1;
      next[qIdx] = { ...cur, subParts: parts, points: newSum };
      return next;
    });
  };

  const applyScorePreset = (
    preset: "standard_bgd" | "p12_025_p3_1" | "all_025" | "all_05" | "all_1"
  ) => {
    setScoringMode("custom");
    setQuestions((prev) =>
      prev.map((q) => {
        const t = q.type || "multiple_choice";
        let pts = q.points || 1;
        if (preset === "standard_bgd") {
          pts =
            t === "multiple_choice"
              ? 0.25
              : t === "true_false"
              ? 1
              : t === "short_answer"
              ? 0.5
              : 1;
        } else if (preset === "p12_025_p3_1") {
          pts =
            t === "multiple_choice" || t === "true_false" ? 0.25 : 1;
        } else if (preset === "all_025") {
          pts = 0.25;
        } else if (preset === "all_05") {
          pts = 0.5;
        } else if (preset === "all_1") {
          pts = 1;
        }
        return { ...q, points: pts };
      })
    );
  };

  const handleQuestionImageUpload = async (qIdx: number, file: File) => {
    const qId = questions[qIdx]?.id;
    if (!qId) return;
    setUploadingQId(qId);
    try {
      const res = await uploadToCloudinary(file, "fprep-study/exam-questions");
      updateQuestion(qIdx, { imageUrl: res.url });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Tải ảnh câu hỏi thất bại");
    } finally {
      setUploadingQId(null);
    }
  };

  // Computed scoring summary
  const customTotalPoints = useMemo(() => {
    return Number(
      questions
        .reduce((sum, q) => sum + (Number(q.points) || 0), 0)
        .toFixed(2)
    );
  }, [questions]);

  const effectiveMaxScore =
    scoringMode === "custom"
      ? customTotalPoints > 0
        ? customTotalPoints
        : maxScore
      : maxScore;

  const equalPerQ =
    questions.length > 0 ? maxScore / questions.length : 0;

  const typeCounts = useMemo(() => {
    const counts = { mc: 0, tf: 0, sa: 0, essay: 0 };
    questions.forEach((q) => {
      const t = q.type || "multiple_choice";
      if (t === "true_false") counts.tf += 1;
      else if (t === "short_answer") counts.sa += 1;
      else if (t === "essay") counts.essay += 1;
      else counts.mc += 1;
    });
    return counts;
  }, [questions]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) {
      alert("Vui lòng nhập tên đề thi.");
      return;
    }
    setSaving(true);
    try {
      const cleanQuestions: ExamQuestion[] = questions
        .filter((q) => q.text.trim())
        .map((q) => {
          const qType: QuestionType = q.type || "multiple_choice";
          const cleanSubParts =
            qType === "essay" && q.subParts && q.subParts.length > 0
              ? q.subParts
                  .filter((sp) => sp.prompt.trim())
                  .map((sp) => ({
                    id: sp.id,
                    label: sp.label.trim() || "a",
                    prompt: sp.prompt.trim(),
                    points: Math.max(0.05, Number(sp.points) || 0.5),
                    rubricGuide: sp.rubricGuide?.trim() || undefined,
                    sampleAnswer: sp.sampleAnswer?.trim() || undefined,
                  }))
              : undefined;

          const subSum =
            cleanSubParts && cleanSubParts.length > 0
              ? Number(
                  cleanSubParts
                    .reduce((s, p) => s + p.points, 0)
                    .toFixed(2)
                )
              : undefined;

          return {
            id: q.id,
            type: qType,
            text: q.text.trim(),
            imageUrl: q.imageUrl?.trim() || undefined,
            exerciseInstruction: q.exerciseInstruction?.trim() || undefined,
            passageTitle: q.passageTitle?.trim() || undefined,
            passageAuthor: q.passageAuthor?.trim() || undefined,
            passage: q.passage?.trim() || undefined,
            orderedSentences:
              q.orderedSentences && q.orderedSentences.length > 0
                ? q.orderedSentences
                : undefined,
            options:
              qType === "multiple_choice"
                ? q.options.map((o) => o.trim())
                : [],
            correctIndex: qType === "multiple_choice" ? q.correctIndex : 0,
            statements:
              qType === "true_false"
                ? (q.statements || makeDefaultStatements()).map((s) => ({
                    ...s,
                    statement: s.statement.trim(),
                  }))
                : undefined,
            shortAnswerCorrect:
              qType === "short_answer"
                ? q.shortAnswerCorrect?.trim() || ""
                : undefined,
            shortAnswerAccepted:
              qType === "short_answer"
                ? q.shortAnswerAccepted && q.shortAnswerAccepted.length > 0
                  ? q.shortAnswerAccepted
                  : q.shortAnswerCorrect?.trim()
                  ? [q.shortAnswerCorrect.trim()]
                  : []
                : undefined,
            rubricGuide:
              qType === "essay"
                ? q.rubricGuide?.trim() || undefined
                : undefined,
            sampleAnswer:
              qType === "essay"
                ? q.sampleAnswer?.trim() || undefined
                : undefined,
            subParts: cleanSubParts,
            explanation: q.explanation?.trim() || undefined,
            points:
              scoringMode === "custom"
                ? subSum ?? Math.max(0.05, Number(q.points) || 0.25)
                : undefined,
          };
        });

      const resolvedPeriod =
        examPeriod === "__custom__"
          ? customPeriod.trim() || "Kiểm tra khác"
          : examPeriod;

      const resolvedMaxScore =
        scoringMode === "custom"
          ? cleanQuestions.reduce((s, q) => s + (q.points || 1), 0) || 10
          : Math.max(1, Number(maxScore) || 10);

      const payload = {
        title: title.trim(),
        description: description.trim(),
        thumbnailUrl: thumbnailUrl.trim(),
        category: category.trim() || "Tổng hợp",
        examPeriod: resolvedPeriod,
        durationMinutes: Number(durationMinutes) || 30,
        maxScore: Number(resolvedMaxScore.toFixed(2)),
        scoringMode,
        passScore: Math.min(100, Math.max(0, Number(passScore) || 50)),
        courseId: isStandalone ? undefined : courseId || undefined,
        isStandalone,
        allowGuestAccess,
        isPublished,
        questions: cleanQuestions,
        createdBy: user?.uid || "admin",
      };

      if (isNew) {
        const newId = await createExam(payload);
        router.replace(`/admin/exams/${newId}/edit`);
      } else {
        await updateExam(examId, payload);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu đề thi thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminGuard>
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        {/* Sticky Top Action Bar */}
        <div className="sticky top-16 lg:top-[72px] z-20 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 px-5 py-3.5 shadow-soft flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại</span>
            </Link>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {isNew ? "Tạo đề thi mới" : title || "Chỉnh sửa đề thi"}
              </h1>
              <p className="text-xs font-semibold text-slate-500 flex flex-wrap items-center gap-2">
                <span>{questions.length} câu hỏi</span>
                <span>•</span>
                <span className="text-indigo-700 font-extrabold">
                  Tổng: {formatScoreNumber(effectiveMaxScore)} điểm
                </span>
                <span className="hidden sm:inline">
                  ({scoringMode === "custom" ? "Điểm riêng từng câu" : "Chia đều"})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isNew && (
              <Link
                href={`/exams/${examId}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700"
              >
                <ExternalLink className="w-4 h-4" />
                <span className="hidden sm:inline">Xem đề</span>
              </Link>
            )}
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => handleSave()}
              className="shine inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-xs sm:text-sm shadow-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : savedNotice ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {saving
                  ? "Đang lưu..."
                  : savedNotice
                  ? "Đã lưu thay đổi!"
                  : isNew
                  ? "Tạo đề thi"
                  : "Lưu thay đổi"}
              </span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-44 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />
          </div>
        ) : notFound ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              Không tìm thấy đề thi
            </h2>
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại danh sách đề thi
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* SECTION 1: EXAM INFO & SETTINGS (COLLAPSIBLE) */}
            <section className="bg-white rounded-3xl border border-slate-200/90 shadow-soft overflow-hidden">
              <button
                type="button"
                onClick={() => setMetaCollapsed((c) => !c)}
                className="w-full px-6 py-4 flex items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-100 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <SubjectIcon subject={category} size="sm" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Thông tin chung &amp; Cài đặt đề thi
                    </h2>
                    <p className="text-xs text-slate-500">
                      {category} · {examPeriod === "__custom__" ? customPeriod : examPeriod} · {durationMinutes} phút
                    </p>
                  </div>
                </div>
                {metaCollapsed ? (
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                ) : (
                  <ChevronUp className="w-5 h-5 text-slate-400" />
                )}
              </button>

              {!metaCollapsed && (
                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Tên đề thi *
                      </label>
                      <input
                        required
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="VD: Đề kiểm tra Giữa kì 1 môn Toán 10 — Đề số 01"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Môn học
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:border-indigo-500"
                      >
                        {SUBJECT_NAMES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Kì kiểm tra
                      </label>
                      <select
                        value={examPeriod}
                        onChange={(e) => setExamPeriod(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:border-indigo-500"
                      >
                        {EXAM_PERIODS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                        <option value="__custom__">+ Tự nhập...</option>
                      </select>
                    </div>

                    {examPeriod === "__custom__" && (
                      <div className="md:col-span-2">
                        <input
                          type="text"
                          value={customPeriod}
                          onChange={(e) => setCustomPeriod(e.target.value)}
                          placeholder="Nhập tên kì kiểm tra..."
                          className="w-full px-4 py-2.5 rounded-xl border border-indigo-300 text-sm focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Thời gian làm bài (phút)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={durationMinutes}
                        onChange={(e) =>
                          setDurationMinutes(Number(e.target.value))
                        }
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Điểm đạt yêu cầu (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={passScore}
                        onChange={(e) => setPassScore(Number(e.target.value))}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                      Mô tả đề thi
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Mô tả cấu trúc đề, phạm vi kiến thức..."
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <CloudinaryUploadField
                    label="Ảnh bìa đề thi (16:9 · hiển thị SEO / chia sẻ)"
                    value={thumbnailUrl}
                    onChange={setThumbnailUrl}
                    accept="image/*"
                    folder="fprep-study/exams"
                    previewType="image"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 bg-emerald-50/40 cursor-pointer text-xs sm:text-sm font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={allowGuestAccess}
                        onChange={(e) => setAllowGuestAccess(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      Làm ngay không cần ĐN
                    </label>
                    <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer text-xs sm:text-sm font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isStandalone}
                        onChange={(e) => setIsStandalone(e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                      Đề thi ngoài
                    </label>
                    <label className="flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer text-xs sm:text-sm font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      Xuất bản công khai
                    </label>
                  </div>

                  {!isStandalone && courses.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Gắn vào khoá học
                      </label>
                      <select
                        value={courseId}
                        onChange={(e) => setCourseId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="">-- Chọn khoá học --</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* SECTION 2: SCORING TOOLBAR (PER-QUESTION & PRESETS) */}
            <section className="bg-white rounded-3xl border border-indigo-200/80 p-5 sm:p-6 shadow-soft space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <SlidersHorizontal className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Cấu hình thang điểm &amp; Set điểm từng câu
                    </h2>
                    <p className="text-xs text-slate-500">
                      {typeCounts.mc} TN 4PA · {typeCounts.tf} Đúng/Sai ·{" "}
                      {typeCounts.sa} TL ngắn · {typeCounts.essay} Tự luận
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm shadow-xs">
                  <Award className="w-4 h-4" />
                  <span>Tổng: {formatScoreNumber(effectiveMaxScore)} điểm</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200 gap-1">
                  <button
                    type="button"
                    onClick={() => setScoringMode("custom")}
                    className={cn(
                      "flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                      scoringMode === "custom"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Set điểm riêng từng câu
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoringMode("equal")}
                    className={cn(
                      "flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                      scoringMode === "equal"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Chia đều điểm ({formatScoreNumber(equalPerQ)}đ/câu)
                  </button>
                </div>

                {scoringMode === "equal" && (
                  <select
                    value={maxScore}
                    onChange={(e) => setMaxScore(Number(e.target.value))}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800"
                  >
                    {SCORE_SCALE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Quick Batch Scoring Presets */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Set nhanh:
                </span>
                <button
                  type="button"
                  onClick={() => applyScorePreset("p12_025_p3_1")}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-xs font-bold cursor-pointer"
                >
                  P1 &amp; P2: 0.25đ · P3: 1đ
                </button>
                <button
                  type="button"
                  onClick={() => applyScorePreset("standard_bgd")}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold cursor-pointer"
                >
                  Chuẩn Bộ GD (0.25 / 1 / 0.5 / 1)
                </button>
                <button
                  type="button"
                  onClick={() => applyScorePreset("all_025")}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Tất cả 0.25đ
                </button>
                <button
                  type="button"
                  onClick={() => applyScorePreset("all_05")}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Tất cả 0.5đ
                </button>
                <button
                  type="button"
                  onClick={() => applyScorePreset("all_1")}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Tất cả 1đ
                </button>
              </div>
            </section>

            {/* SECTION 3: QUESTIONS LIST */}
            <div className="space-y-4">
              {questions.map((q, qIdx) => {
                const qType: QuestionType = q.type || "multiple_choice";
                const showPreview = Boolean(previewMap[q.id]);
                const showPassage =
                  Boolean(passageOpenMap[q.id]) ||
                  Boolean(q.passage || q.exerciseInstruction);
                const hasSubParts =
                  qType === "essay" && q.subParts && q.subParts.length > 0;

                return (
                  <div
                    key={q.id}
                    className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-soft space-y-4"
                  >
                    {/* Question Header: Number, Type, Individual Score Input, Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                          {qIdx + 1}
                        </span>
                        <span className="font-extrabold text-sm text-slate-900">
                          Câu {qIdx + 1}
                        </span>

                        <select
                          value={qType}
                          onChange={(e) => {
                            const nextType = e.target.value as QuestionType;
                            updateQuestion(qIdx, {
                              type: nextType,
                              statements:
                                nextType === "true_false" &&
                                (!q.statements || q.statements.length === 0)
                                  ? makeDefaultStatements()
                                  : q.statements,
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="multiple_choice">
                            Trắc nghiệm 4 phương án
                          </option>
                          <option value="true_false">
                            Trắc nghiệm Đúng / Sai
                          </option>
                          <option value="short_answer">Trả lời ngắn</option>
                          <option value="essay">Tự luận (FPREP chấm)</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Per-Question Points Input (Always Visible & Editable!) */}
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/90">
                          <span className="text-[11px] font-extrabold text-amber-800">
                            Điểm:
                          </span>
                          <input
                            type="number"
                            step="0.05"
                            min="0.05"
                            value={
                              scoringMode === "custom"
                                ? q.points ?? 0.25
                                : Number(equalPerQ.toFixed(2))
                            }
                            disabled={Boolean(hasSubParts)}
                            title={
                              hasSubParts
                                ? "Điểm câu tự luận tự cộng từ các ý nhỏ bên dưới"
                                : "Nhập điểm riêng cho câu hỏi này"
                            }
                            onChange={(e) =>
                              setQuestionPoints(qIdx, Number(e.target.value))
                            }
                            className="w-16 px-2 py-0.5 rounded-lg bg-white border border-amber-300 text-xs font-extrabold text-amber-950 text-center focus:outline-none focus:border-indigo-500 disabled:bg-amber-100/60"
                          />
                          <span className="text-[11px] font-bold text-amber-700">
                            đ
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setPreviewMap((p) => ({
                              ...p,
                              [q.id]: !p[q.id],
                            }))
                          }
                          className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer",
                            showPreview
                              ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {showPreview ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>Xem LaTeX</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setPassageOpenMap((p) => ({
                              ...p,
                              [q.id]: !p[q.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Thêm / sửa ngữ liệu đoạn văn"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Ngữ liệu</span>
                        </button>

                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-bold cursor-pointer">
                          {uploadingQId === q.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>{q.imageUrl ? "Đổi ảnh" : "Ảnh"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingQId === q.id}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleQuestionImageUpload(qIdx, f);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>

                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeQuestion(qIdx)}
                            className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="Xóa câu hỏi này"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Optional Passage / Reading Section */}
                    {showPassage && (
                      <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={q.passageTitle || ""}
                            onChange={(e) =>
                              updateQuestion(qIdx, {
                                passageTitle: e.target.value,
                              })
                            }
                            placeholder="Tiêu đề đoạn văn / ngữ liệu (nếu có)..."
                            className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                          />
                          <input
                            type="text"
                            value={q.passageAuthor || ""}
                            onChange={(e) =>
                              updateQuestion(qIdx, {
                                passageAuthor: e.target.value,
                              })
                            }
                            placeholder="Tác giả / nguồn trích dẫn (nếu có)..."
                            className="px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <input
                          type="text"
                          value={q.exerciseInstruction || ""}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              exerciseInstruction: e.target.value,
                            })
                          }
                          placeholder="Hướng dẫn bài tập (VD: Đọc đoạn trích sau và trả lời câu hỏi...)"
                          className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs italic focus:outline-none focus:border-indigo-500"
                        />
                        <textarea
                          rows={3}
                          value={q.passage || ""}
                          onChange={(e) =>
                            updateQuestion(qIdx, { passage: e.target.value })
                          }
                          placeholder="Nội dung đoạn văn / bài đọc / bảng tư liệu..."
                          className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs leading-relaxed focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    )}

                    {/* Question Stem */}
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={q.text}
                        onChange={(e) =>
                          updateQuestion(qIdx, { text: e.target.value })
                        }
                        placeholder="Nhập nội dung câu hỏi (hỗ trợ công thức LaTeX $...$ và bảng Markdown | ... |)..."
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm font-medium text-slate-900 leading-relaxed focus:outline-none focus:border-indigo-500"
                      />

                      {showPreview && q.text.trim() && (
                        <div className="p-4 rounded-2xl bg-indigo-50/40 border border-indigo-200/80 text-sm text-slate-900">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 block mb-1.5">
                            Xem trước hiển thị (KaTeX &amp; Bảng):
                          </span>
                          <LatexRenderer content={q.text} />
                        </div>
                      )}
                    </div>

                    {/* Question Image Preview */}
                    {q.imageUrl && (
                      <div className="relative inline-block rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-w-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.imageUrl}
                          alt={`Hình câu ${qIdx + 1}`}
                          className="max-h-56 w-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuestion(qIdx, { imageUrl: "" })}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                          title="Xóa ảnh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* FORMAT 1: MULTIPLE CHOICE */}
                    {qType === "multiple_choice" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = q.correctIndex === optIdx;
                          return (
                            <div
                              key={optIdx}
                              className={cn(
                                "flex items-center gap-2 p-2.5 rounded-2xl border transition-colors",
                                isCorrect
                                  ? "bg-emerald-50/70 border-emerald-400"
                                  : "bg-white border-slate-200"
                              )}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuestion(qIdx, { correctIndex: optIdx })
                                }
                                title="Chọn làm đáp án đúng"
                                className={cn(
                                  "w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 cursor-pointer",
                                  isCorrect
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-emerald-100"
                                )}
                              >
                                {LETTERS[optIdx] || optIdx + 1}
                              </button>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) =>
                                  updateOption(qIdx, optIdx, e.target.value)
                                }
                                placeholder={`Phương án ${LETTERS[optIdx]}...`}
                                className="flex-1 bg-transparent text-sm font-medium text-slate-900 focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* FORMAT 2: TRUE / FALSE */}
                    {qType === "true_false" && (
                      <div className="space-y-2">
                        {(q.statements || makeDefaultStatements()).map(
                          (st, sIdx) => (
                            <div
                              key={st.id}
                              className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200"
                            >
                              <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                                {st.label})
                              </span>
                              <input
                                type="text"
                                value={st.statement}
                                onChange={(e) => {
                                  const nextSts = [
                                    ...(q.statements || makeDefaultStatements()),
                                  ];
                                  nextSts[sIdx] = {
                                    ...nextSts[sIdx],
                                    statement: e.target.value,
                                  };
                                  updateQuestion(qIdx, { statements: nextSts });
                                }}
                                placeholder={`Nội dung mệnh đề ${st.label})...`}
                                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
                              />
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextSts = [
                                      ...(q.statements ||
                                        makeDefaultStatements()),
                                    ];
                                    nextSts[sIdx] = {
                                      ...nextSts[sIdx],
                                      isCorrect: true,
                                    };
                                    updateQuestion(qIdx, {
                                      statements: nextSts,
                                    });
                                  }}
                                  className={cn(
                                    "px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer",
                                    st.isCorrect
                                      ? "bg-emerald-600 text-white"
                                      : "bg-white border border-slate-200 text-slate-600"
                                  )}
                                >
                                  Đúng
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextSts = [
                                      ...(q.statements ||
                                        makeDefaultStatements()),
                                    ];
                                    nextSts[sIdx] = {
                                      ...nextSts[sIdx],
                                      isCorrect: false,
                                    };
                                    updateQuestion(qIdx, {
                                      statements: nextSts,
                                    });
                                  }}
                                  className={cn(
                                    "px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer",
                                    !st.isCorrect
                                      ? "bg-rose-500 text-white"
                                      : "bg-white border border-slate-200 text-slate-600"
                                  )}
                                >
                                  Sai
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    {/* FORMAT 3: SHORT ANSWER */}
                    {qType === "short_answer" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-amber-50/50 border border-amber-200">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-amber-900">
                            Đáp án chuẩn *
                          </label>
                          <input
                            type="text"
                            value={q.shortAnswerCorrect || ""}
                            onChange={(e) =>
                              updateQuestion(qIdx, {
                                shortAnswerCorrect: e.target.value,
                              })
                            }
                            placeholder="VD: 4/3 hoặc 12.5"
                            className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-mono font-bold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-amber-900">
                            Các đáp án chấp nhận khác (ngăn cách dấu ;)
                          </label>
                          <input
                            type="text"
                            value={(q.shortAnswerAccepted || []).join("; ")}
                            onChange={(e) =>
                              updateQuestion(qIdx, {
                                shortAnswerAccepted: e.target.value
                                  .split(";")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="VD: 1.33; 1,33"
                            className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-mono"
                          />
                        </div>
                      </div>
                    )}

                    {/* FORMAT 4: ESSAY (WITH SUB-PARTS a, b, c... AND PER-PART POINTS) */}
                    {qType === "essay" && (
                      <div className="space-y-3 p-4 rounded-2xl bg-purple-50/40 border border-purple-200/90">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-purple-900">
                            <Sparkles className="w-4 h-4 text-purple-600" />
                            Các ý nhỏ tự luận (a, b, c... set điểm riêng từng ý)
                          </span>
                          <button
                            type="button"
                            onClick={() => addEssaySubPart(qIdx)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm ý nhỏ (a, b...)</span>
                          </button>
                        </div>

                        {q.subParts && q.subParts.length > 0 && (
                          <div className="space-y-3">
                            {q.subParts.map((sp, spIdx) => (
                              <div
                                key={sp.id}
                                className="p-3.5 rounded-2xl bg-white border border-purple-200 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={sp.label}
                                      onChange={(e) =>
                                        updateEssaySubPart(qIdx, spIdx, {
                                          label: e.target.value,
                                        })
                                      }
                                      className="w-10 px-2 py-1 rounded-lg bg-purple-600 text-white font-extrabold text-xs text-center"
                                    />
                                    <span className="text-xs font-bold text-slate-500">
                                      Ý {sp.label})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200">
                                      <span className="text-[11px] font-bold text-amber-800">
                                        Điểm ý {sp.label}):
                                      </span>
                                      <input
                                        type="number"
                                        step="0.05"
                                        min="0.05"
                                        value={sp.points}
                                        onChange={(e) =>
                                          updateEssaySubPart(qIdx, spIdx, {
                                            points: Number(e.target.value),
                                          })
                                        }
                                        className="w-16 px-1.5 py-0.5 rounded bg-white border border-amber-300 text-xs font-extrabold text-center"
                                      />
                                      <span className="text-[11px] font-bold text-amber-700">
                                        đ
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeEssaySubPart(qIdx, spIdx)
                                      }
                                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      title="Xóa ý này"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <textarea
                                  rows={2}
                                  value={sp.prompt}
                                  onChange={(e) =>
                                    updateEssaySubPart(qIdx, spIdx, {
                                      prompt: e.target.value,
                                    })
                                  }
                                  placeholder={`Nội dung yêu cầu ý ${sp.label}) (hỗ trợ KaTeX)...`}
                                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-indigo-500"
                                />

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <textarea
                                    rows={2}
                                    value={sp.rubricGuide || ""}
                                    onChange={(e) =>
                                      updateEssaySubPart(qIdx, spIdx, {
                                        rubricGuide: e.target.value,
                                      })
                                    }
                                    placeholder={`Barem chấm ý ${sp.label})...`}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-indigo-500"
                                  />
                                  <textarea
                                    rows={2}
                                    value={sp.sampleAnswer || ""}
                                    onChange={(e) =>
                                      updateEssaySubPart(qIdx, spIdx, {
                                        sampleAnswer: e.target.value,
                                      })
                                    }
                                    placeholder={`Đáp án mẫu ý ${sp.label})...`}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-indigo-500"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-purple-900">
                              Hướng dẫn chấm chung (Barem)
                            </label>
                            <textarea
                              rows={2}
                              value={q.rubricGuide || ""}
                              onChange={(e) =>
                                updateQuestion(qIdx, {
                                  rubricGuide: e.target.value,
                                })
                              }
                              placeholder="Ghi rõ barem điểm để FPREP Study chấm..."
                              className="w-full px-3 py-2 rounded-xl bg-white border border-purple-200 text-xs focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-purple-900">
                              Đáp án mẫu chung
                            </label>
                            <textarea
                              rows={2}
                              value={q.sampleAnswer || ""}
                              onChange={(e) =>
                                updateQuestion(qIdx, {
                                  sampleAnswer: e.target.value,
                                })
                              }
                              placeholder="Lời giải mẫu tham khảo..."
                              className="w-full px-3 py-2 rounded-xl bg-white border border-purple-200 text-xs focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Explanation */}
                    <textarea
                      rows={2}
                      value={q.explanation || ""}
                      onChange={(e) =>
                        updateQuestion(qIdx, { explanation: e.target.value })
                      }
                      placeholder="Lời giải chi tiết / giải thích (hiển thị sau khi học sinh nộp bài, hỗ trợ KaTeX)..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-blue-50/30 text-xs sm:text-sm text-slate-700 focus:bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                );
              })}
            </div>

            {/* Add Question Bar */}
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-5 flex flex-wrap items-center justify-center gap-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1">
                Thêm câu hỏi mới:
              </span>
              <button
                type="button"
                onClick={() => addQuestion("multiple_choice")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />4 Phương án
              </button>
              <button
                type="button"
                onClick={() => addQuestion("true_false")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Đúng / Sai
              </button>
              <button
                type="button"
                onClick={() => addQuestion("short_answer")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Trả lời ngắn
              </button>
              <button
                type="button"
                onClick={() => addQuestion("essay")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tự luận
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminGuard>
  );
}
