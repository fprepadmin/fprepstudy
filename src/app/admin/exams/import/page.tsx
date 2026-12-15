"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  FileCode,
  FileText,
  Bot,
  Upload,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  CalendarDays,
  Award,
  Clock,
  Loader2,
  ImagePlus,
  Trash2,
  Settings2,
  Eye,
  Sparkles,
  BookOpen,
  Calculator,
  Globe2,
  Landmark,
} from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { CloudinaryUploadField } from "@/components/CloudinaryUploadField";
import { LatexRenderer } from "@/components/LatexRenderer";
import { SubjectIcon } from "@/components/SubjectIcon";
import { useAuth } from "@/context/AuthContext";
import { createExam } from "@/lib/firestore-service";
import { uploadToCloudinary } from "@/lib/cloudinary";
import {
  SUBJECT_NAMES,
  EXAM_PERIODS,
  SCORE_SCALE_PRESETS,
  getSubjectMeta,
  formatScoreNumber,
} from "@/lib/constants";
import {
  SAMPLE_EXAM_JSON,
  SAMPLE_RAW_TEXT,
  PROMPT_CATEGORIES,
  detectPromptCategory,
  validateAndParseExamJSON,
  parseRawTextExam,
  buildExamAiPrompt,
  type PromptCategory,
} from "@/lib/exam-json-parser";
import type { ScoringMode } from "@/types";
import { cn } from "@/lib/utils";

type WizardStep = 1 | 2 | 3;
type InputMode = "json" | "text" | "ai_prompt";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function AdminExamJsonImportPage() {
  const router = useRouter();
  const { user } = useAuth();

  // 3 clean steps: 1 = Info & Scoring | 2 = Input (JSON/Text/AI) | 3 = Preview, Images & Save
  const [step, setStep] = useState<WizardStep>(1);
  const [inputMode, setInputMode] = useState<InputMode>("json");

  // Step 1: Exam metadata & scoring
  const [subject, setSubject] = useState("Toán học");
  const [examPeriod, setExamPeriod] = useState("Giữa kì 1");
  const [customPeriod, setCustomPeriod] = useState("");
  const [maxScore, setMaxScore] = useState(10);
  const [scoringMode, setScoringMode] = useState<ScoringMode>("equal");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [isStandalone, setIsStandalone] = useState(true);
  const [allowGuestAccess, setAllowGuestAccess] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [thumbnailUrl, setThumbnailUrl] = useState("");

  // Step 2: Content editors
  const [jsonContent, setJsonContent] = useState(SAMPLE_EXAM_JSON);
  const [rawTextContent, setRawTextContent] = useState(SAMPLE_RAW_TEXT);
  const [promptCategory, setPromptCategory] = useState<PromptCategory>(() =>
    detectPromptCategory("Toán học")
  );
  const [promptQCount, setPromptQCount] = useState(40);
  const [fileMessage, setFileMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Step 3: Per-question images & save
  const [questionImages, setQuestionImages] = useState<Record<number, string>>(
    {}
  );
  const [uploadingQIdx, setUploadingQIdx] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);

  const resolvedPeriod =
    examPeriod === "__custom__"
      ? customPeriod.trim() || "Kiểm tra khác"
      : examPeriod;

  const parseResult = useMemo(() => {
    if (inputMode === "text") {
      return parseRawTextExam(rawTextContent, {
        category: subject,
        examPeriod: resolvedPeriod,
        maxScore,
        scoringMode,
        durationMinutes,
      });
    }
    return validateAndParseExamJSON(jsonContent, {
      category: subject,
      examPeriod: resolvedPeriod,
      maxScore,
      scoringMode,
    });
  }, [
    inputMode,
    jsonContent,
    rawTextContent,
    subject,
    resolvedPeriod,
    maxScore,
    scoringMode,
    durationMinutes,
  ]);

  const preview = parseResult.valid ? parseResult.parsedExam || null : null;

  const aiPrompt = useMemo(
    () =>
      buildExamAiPrompt({
        categoryKey: promptCategory,
        subject,
        examPeriod: resolvedPeriod,
        questionCount: promptQCount,
        durationMinutes,
        maxScore,
        scoringMode,
      }),
    [
      promptCategory,
      subject,
      resolvedPeriod,
      promptQCount,
      durationMinutes,
      maxScore,
      scoringMode,
    ]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || "");
      if (file.name.toLowerCase().endsWith(".json")) {
        setInputMode("json");
        setJsonContent(content);
      } else {
        setInputMode("text");
        setRawTextContent(content);
      }
      setFileMessage(`Đã nạp tệp: ${file.name}`);
      setTimeout(() => setFileMessage(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleCopySample = async () => {
    await navigator.clipboard.writeText(
      inputMode === "text" ? SAMPLE_RAW_TEXT : SAMPLE_EXAM_JSON
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(aiPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleFormatJson = () => {
    try {
      setJsonContent(JSON.stringify(JSON.parse(jsonContent), null, 2));
    } catch {
      // Ignore if invalid JSON
    }
  };

  const handleQuestionImageUpload = async (qIdx: number, file: File) => {
    setUploadingQIdx(qIdx);
    try {
      const res = await uploadToCloudinary(file, "fprep-study/exam-questions");
      setQuestionImages((prev) => ({ ...prev, [qIdx]: res.url }));
      if (inputMode === "json") {
        try {
          const obj = JSON.parse(jsonContent);
          if (Array.isArray(obj.questions) && obj.questions[qIdx]) {
            obj.questions[qIdx].imageUrl = res.url;
            setJsonContent(JSON.stringify(obj, null, 2));
          }
        } catch {
          // Keep in questionImages state
        }
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Tải ảnh câu hỏi thất bại");
    } finally {
      setUploadingQIdx(null);
    }
  };

  const handleRemoveQuestionImage = (qIdx: number) => {
    setQuestionImages((prev) => {
      const next = { ...prev };
      delete next[qIdx];
      return next;
    });
  };

  const handleSaveExam = async () => {
    if (!preview || preview.questions.length === 0) return;
    setImporting(true);
    try {
      const mergedQuestions = preview.questions.map((q, idx) => ({
        ...q,
        imageUrl: questionImages[idx] || q.imageUrl || undefined,
      }));
      await createExam({
        title: preview.title,
        description: preview.description,
        thumbnailUrl: thumbnailUrl.trim() || preview.thumbnailUrl,
        category: preview.category || subject,
        examPeriod: preview.examPeriod || resolvedPeriod,
        durationMinutes: preview.durationMinutes || durationMinutes,
        maxScore: preview.maxScore || maxScore,
        scoringMode: preview.scoringMode || scoringMode,
        passScore: preview.passScore ?? 50,
        isStandalone,
        allowGuestAccess,
        isPublished,
        questions: mergedQuestions,
        createdBy: user?.uid || "admin",
      });
      router.push("/admin/exams");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lưu đề thi thất bại");
    } finally {
      setImporting(false);
    }
  };

  const stepsMeta = [
    { num: 1 as WizardStep, title: "Thông tin & Điểm", icon: Settings2 },
    { num: 2 as WizardStep, title: "Nhập JSON / Văn bản / AI", icon: FileCode },
    { num: 3 as WizardStep, title: "Xem trước, Ảnh & Lưu", icon: Eye },
  ];

  const previewSubjectMeta = getSubjectMeta(preview?.category || subject);
  const previewMaxScore = preview?.maxScore || maxScore;
  const previewCount = preview?.questions.length || 0;

  return (
    <AdminGuard>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Clean Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại Quản lý Đề thi
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Nhập đề thi nhanh
            </h1>
          </div>

          {preview && step === 3 && (
            <button
              type="button"
              onClick={handleSaveExam}
              disabled={importing}
              className="shine inline-flex items-center gap-2 h-11 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-sm shadow-soft hover:brightness-105 disabled:opacity-50 cursor-pointer"
            >
              {importing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{importing ? "Đang lưu..." : "Lưu đề thi lên hệ thống"}</span>
            </button>
          )}
        </div>

        {/* Clean 3-Step Wizard Stepper */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-2 shadow-soft grid grid-cols-3 gap-2">
          {stepsMeta.map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const completed = step > s.num;
            const disabled = s.num === 3 && !preview;
            return (
              <button
                key={s.num}
                type="button"
                disabled={disabled}
                onClick={() => setStep(s.num)}
                className={cn(
                  "flex items-center justify-center sm:justify-start gap-2.5 px-3 sm:px-4 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : completed
                    ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "text-slate-600 hover:bg-slate-50"
                )}
              >
                <span
                  className={cn(
                    "w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0",
                    active
                      ? "bg-white/20 text-white"
                      : completed
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-500"
                  )}
                >
                  {completed ? <Check className="w-4 h-4" /> : s.num}
                </span>
                <Icon className="w-4 h-4 hidden md:block shrink-0" />
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================== */}
        {/* STEP 1: EXAM METADATA, SCORING & COVER THUMBNAIL (FOCUSED)     */}
        {/* ============================================================== */}
        {step === 1 && (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft space-y-6 animate-fade-up">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Bước 1: Cấu hình môn học, kì kiểm tra &amp; thang điểm
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Các thông số này sẽ tự động áp dụng cho đề thi khi bạn nhập ở bước tiếp theo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Môn học
                </label>
                <div className="flex items-center gap-2">
                  <SubjectIcon subject={subject} size="md" />
                  <select
                    value={subject}
                    onChange={(e) => {
                      const nextSubject = e.target.value;
                      setSubject(nextSubject);
                      const detected = detectPromptCategory(nextSubject);
                      setPromptCategory(detected);
                      const catMeta = PROMPT_CATEGORIES.find(
                        (c) => c.key === detected
                      );
                      if (catMeta) setDurationMinutes(catMeta.defaultDuration);
                    }}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    {SUBJECT_NAMES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Kì kiểm tra
                </label>
                <select
                  value={examPeriod}
                  onChange={(e) => setExamPeriod(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {EXAM_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  <option value="__custom__">+ Tự nhập...</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Thời gian (phút)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {examPeriod === "__custom__" && (
              <input
                type="text"
                value={customPeriod}
                onChange={(e) => setCustomPeriod(e.target.value)}
                placeholder="Nhập tên kì kiểm tra..."
                className="w-full px-4 py-2.5 rounded-xl border border-indigo-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Cách tính điểm
                </label>
                <select
                  value={scoringMode}
                  onChange={(e) => setScoringMode(e.target.value as ScoringMode)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="equal">Chia đều điểm cho mỗi câu</option>
                  <option value="custom">Tự set điểm riêng từng câu (theo JSON)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Thang điểm tối đa
                </label>
                <select
                  value={maxScore}
                  onChange={(e) => setMaxScore(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {SCORE_SCALE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <CloudinaryUploadField
              label="Ảnh bìa đề thi (16:9 · hiển thị khi chia sẻ SEO / Zalo / Facebook)"
              value={thumbnailUrl}
              onChange={(url) => setThumbnailUrl(url)}
              accept="image/*"
              folder="fprep-study/exams"
              previewType="image"
              placeholder="Dán link ảnh hoặc tải lên Cloudinary..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="flex items-center gap-2.5 p-3.5 rounded-2xl border border-slate-200 bg-emerald-50/40 cursor-pointer text-sm font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={allowGuestAccess}
                  onChange={(e) => setAllowGuestAccess(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                Làm ngay không cần ĐN
              </label>
              <label className="flex items-center gap-2.5 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer text-sm font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={isStandalone}
                  onChange={(e) => setIsStandalone(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600"
                />
                Đề thi ngoài
              </label>
              <label className="flex items-center gap-2.5 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer text-sm font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
                Xuất bản công khai
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 h-12 px-7 rounded-2xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700 cursor-pointer"
              >
                <span>Tiếp theo: Nhập nội dung đề</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STEP 2: CLEAN CONTENT INPUT (JSON / RAW TEXT / AI PROMPT)      */}
        {/* ============================================================== */}
        {step === 2 && (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft space-y-5 animate-fade-up">
            {/* Mode Switcher + File Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200/80 gap-1">
                <button
                  type="button"
                  onClick={() => setInputMode("json")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                    inputMode === "json"
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <FileCode className="w-4 h-4" />
                  Mã JSON
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("text")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                    inputMode === "text"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <FileText className="w-4 h-4" />
                  Đề văn bản
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("ai_prompt")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                    inputMode === "ai_prompt"
                      ? "bg-white text-amber-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Bot className="w-4 h-4" />
                  Prompt AI
                </button>
              </div>

              {inputMode !== "ai_prompt" && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Tải file .json / .txt</span>
                    <input
                      type="file"
                      accept=".json,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleCopySample}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>{copied ? "Đã chép mẫu" : "Chép mẫu"}</span>
                  </button>
                  {inputMode === "json" && (
                    <button
                      type="button"
                      onClick={handleFormatJson}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Làm đẹp
                    </button>
                  )}
                </div>
              )}
            </div>

            {fileMessage && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                ✓ {fileMessage}
              </div>
            )}

            {/* Active Editor */}
            {inputMode === "json" && (
              <textarea
                rows={18}
                value={jsonContent}
                onChange={(e) => setJsonContent(e.target.value)}
                spellCheck={false}
                placeholder="Dán mã JSON đề thi vào đây (hỗ trợ công thức LaTeX $...$ và đủ 4 dạng thức)..."
                className="w-full p-4 rounded-2xl border border-slate-700 font-mono text-xs sm:text-[13px] bg-slate-900 text-emerald-100 placeholder:text-slate-500 focus:outline-none leading-relaxed"
              />
            )}

            {inputMode === "text" && (
              <textarea
                rows={18}
                value={rawTextContent}
                onChange={(e) => setRawTextContent(e.target.value)}
                placeholder="Dán nội dung đề thi dạng Câu 1: ... A. B. C. D. Đáp án: B Lời giải: ..."
                className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:outline-none leading-relaxed"
              />
            )}

            {inputMode === "ai_prompt" && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Chọn nhóm môn học (Chuẩn Prompt K6T3Exam)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">
                        Số câu gợi ý:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={promptQCount}
                        onChange={(e) => setPromptQCount(Number(e.target.value))}
                        className="w-20 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {PROMPT_CATEGORIES.map((cat) => {
                      const active = promptCategory === cat.key;
                      const CatIcon =
                        cat.key === "literature"
                          ? BookOpen
                          : cat.key === "english"
                          ? Globe2
                          : cat.key === "social_sciences"
                          ? Landmark
                          : Calculator;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => {
                            setPromptCategory(cat.key);
                            setDurationMinutes(cat.defaultDuration);
                          }}
                          className={cn(
                            "text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer space-y-1.5",
                            active
                              ? "border-indigo-600 bg-indigo-50/70 shadow-xs"
                              : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "w-8 h-8 rounded-xl flex items-center justify-center",
                                active
                                  ? "bg-indigo-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              <CatIcon className="w-4 h-4" />
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {cat.defaultDuration}p
                            </span>
                          </div>
                          <p
                            className={cn(
                              "text-sm font-extrabold",
                              active ? "text-indigo-900" : "text-slate-900"
                            )}
                          >
                            {cat.label}
                          </p>
                          <p className="text-[11px] text-slate-500 leading-snug">
                            {cat.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-2 bg-amber-50/70 border border-amber-200/80 px-4 py-2.5 rounded-2xl">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Sao chép Prompt chuẩn K6T3Exam bên dưới dán vào ChatGPT / Gemini kèm ảnh hoặc PDF đề thi, rồi quay lại tab <strong>Mã JSON</strong> để dán kết quả.
                  </span>
                </p>

                <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 text-xs font-mono max-h-96 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {aiPrompt}
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedPrompt ? "Đã sao chép Prompt!" : "Sao chép Prompt AI"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("json")}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200 cursor-pointer"
                  >
                    <span>Chuyển sang dán mã JSON →</span>
                  </button>
                </div>
              </div>
            )}

            {/* Validation Status Banner */}
            {inputMode !== "ai_prompt" && (
              parseResult.valid && preview ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>
                      Hợp lệ! Đã nhận diện <strong>{preview.questions.length} câu hỏi</strong> cho đề &ldquo;{preview.title}&rdquo;.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Cần sửa {parseResult.errors.length} lỗi:</span>
                  </div>
                  <ul className="list-disc list-inside text-xs text-rose-600 space-y-0.5">
                    {parseResult.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Quay lại
              </button>
              <button
                type="button"
                disabled={!preview}
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 h-12 px-7 rounded-2xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                <span>Xem trước LaTeX &amp; Gắn ảnh</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STEP 3: FULL-WIDTH LATEX PREVIEW, QUESTION IMAGES & PUBLISH    */}
        {/* ============================================================== */}
        {step === 3 && preview && (
          <div className="space-y-5 animate-fade-up">
            {/* Exam Summary Card */}
            <div className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className={`px-3 py-1 rounded-full border ${previewSubjectMeta.badgeClass}`}>
                    {preview.category}
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {preview.examPeriod}
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700">
                    <Award className="w-3.5 h-3.5" />
                    Thang {formatScoreNumber(previewMaxScore)}đ
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    <Clock className="w-3.5 h-3.5" />
                    {preview.durationMinutes} phút · {previewCount} câu
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {preview.title}
                </h2>
                {preview.description && (
                  <p className="text-sm text-slate-600">{preview.description}</p>
                )}
              </div>

              {(thumbnailUrl || preview.thumbnailUrl) && (
                <div className="w-full md:w-52 aspect-video rounded-2xl overflow-hidden border border-slate-200 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumbnailUrl || preview.thumbnailUrl}
                    alt="Ảnh bìa đề thi"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Clean Full-Width Question Preview Cards */}
            <div className="space-y-4">
              {preview.questions.map((q, qIdx) => {
                const qPts =
                  preview.scoringMode === "custom"
                    ? q.points || 1
                    : previewMaxScore / Math.max(1, previewCount);
                const qType = q.type || "multiple_choice";
                const typeBadge =
                  qType === "true_false"
                    ? { label: "Đúng / Sai", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
                    : qType === "short_answer"
                    ? { label: "Trả lời ngắn", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                    : qType === "essay"
                    ? { label: "Tự luận · FPREP chấm", cls: "bg-purple-50 text-purple-700 border-purple-200" }
                    : { label: "4 Phương án", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
                const resolvedImg = questionImages[qIdx] || q.imageUrl;

                return (
                  <div
                    key={q.id || qIdx}
                    className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 space-y-4 shadow-soft"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-extrabold text-xs flex items-center justify-center">
                          {qIdx + 1}
                        </span>
                        <span className="font-bold text-sm text-slate-900">
                          Câu {qIdx + 1}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${typeBadge.cls}`}
                        >
                          {typeBadge.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-bold cursor-pointer transition-colors">
                          {uploadingQIdx === qIdx ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>{resolvedImg ? "Đổi ảnh câu hỏi" : "Thêm ảnh câu hỏi"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingQIdx === qIdx}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleQuestionImageUpload(qIdx, f);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>
                        <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 text-xs font-extrabold">
                          {formatScoreNumber(qPts)} điểm
                        </span>
                      </div>
                    </div>

                    {q.exerciseInstruction && (
                      <div className="px-4 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs sm:text-sm italic font-semibold text-indigo-900">
                        <LatexRenderer content={q.exerciseInstruction} />
                      </div>
                    )}

                    {q.passage && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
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

                    <div className="text-base font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                      <LatexRenderer content={q.text} />
                    </div>

                    {q.orderedSentences && q.orderedSentences.length > 0 && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        {q.orderedSentences.map((item, sIdx) => (
                          <div
                            key={sIdx}
                            className="flex items-start gap-2.5 text-sm text-slate-800 leading-relaxed"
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

                    {resolvedImg && (
                      <div className="relative inline-block rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-w-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolvedImg}
                          alt={`Ảnh câu ${qIdx + 1}`}
                          className="max-h-60 w-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestionImage(qIdx)}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                          title="Xóa ảnh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {qType === "multiple_choice" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = q.correctIndex === optIdx;
                          return (
                            <div
                              key={optIdx}
                              className={cn(
                                "p-3.5 rounded-2xl border text-sm flex items-start gap-2.5",
                                isCorrect
                                  ? "bg-emerald-50 border-emerald-400 text-emerald-950 font-bold"
                                  : "bg-slate-50 border-slate-200 text-slate-700"
                              )}
                            >
                              <span
                                className={cn(
                                  "w-6 h-6 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0",
                                  isCorrect
                                    ? "bg-emerald-600 text-white"
                                    : "bg-white border border-slate-200 text-slate-600"
                                )}
                              >
                                {LETTERS[optIdx] || optIdx + 1}
                              </span>
                              <span className="flex-1 pt-0.5">
                                <LatexRenderer content={opt} inline />
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {qType === "true_false" && (
                      <div className="space-y-2">
                        {(q.statements || []).map((st) => (
                          <div
                            key={st.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm flex items-center justify-between gap-2"
                          >
                            <span className="text-slate-800">
                              <strong className="mr-1.5">{st.label})</strong>
                              <LatexRenderer content={st.statement} inline />
                            </span>
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-md text-[11px] font-extrabold shrink-0",
                                st.isCorrect
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              )}
                            >
                              {st.isCorrect ? "ĐÚNG" : "SAI"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {qType === "short_answer" && (
                      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm">
                        <span className="text-amber-800 font-semibold">
                          Đáp án chuẩn:{" "}
                        </span>
                        <strong className="font-mono bg-white px-2.5 py-0.5 rounded border border-amber-200 text-amber-950">
                          {q.shortAnswerCorrect}
                        </strong>
                      </div>
                    )}

                    {qType === "essay" && (
                      <div className="space-y-3">
                        {q.subParts && q.subParts.length > 0 && (
                          <div className="space-y-2.5">
                            {q.subParts.map((sp) => (
                              <div
                                key={sp.id}
                                className="p-3.5 rounded-2xl bg-purple-50/50 border border-purple-200/80 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2 flex-1">
                                    <span className="px-2 py-0.5 rounded-lg bg-purple-600 text-white text-xs font-extrabold shrink-0">
                                      {sp.label})
                                    </span>
                                    <div className="text-sm font-semibold text-slate-900 leading-relaxed">
                                      <LatexRenderer content={sp.prompt} inline />
                                    </div>
                                  </div>
                                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 text-[11px] font-extrabold shrink-0">
                                    {formatScoreNumber(sp.points)} điểm
                                  </span>
                                </div>
                                {(sp.rubricGuide || sp.sampleAnswer) && (
                                  <div className="pl-7 space-y-2 text-xs text-slate-700 leading-relaxed">
                                    {sp.rubricGuide && (
                                      <div className="space-y-0.5">
                                        <strong className="block text-purple-800">
                                          Barem:
                                        </strong>
                                        <div className="whitespace-pre-line">
                                          <LatexRenderer content={sp.rubricGuide} />
                                        </div>
                                      </div>
                                    )}
                                    {sp.sampleAnswer && (
                                      <div className="space-y-0.5">
                                        <strong className="block text-emerald-800">
                                          Đáp án mẫu:
                                        </strong>
                                        <div className="whitespace-pre-line">
                                          <LatexRenderer content={sp.sampleAnswer} />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {(q.rubricGuide || q.sampleAnswer) && (
                          <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 text-xs sm:text-sm space-y-3 leading-relaxed">
                            {q.rubricGuide && (
                              <div className="text-slate-700 space-y-1">
                                <strong className="block text-purple-900 font-extrabold">
                                  Barem điểm:
                                </strong>
                                <div className="whitespace-pre-line">
                                  <LatexRenderer content={q.rubricGuide} />
                                </div>
                              </div>
                            )}
                            {q.sampleAnswer && (
                              <div className="text-slate-700 space-y-1 pt-2 border-t border-purple-200/70">
                                <strong className="block text-purple-900 font-extrabold">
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
                      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs sm:text-sm text-slate-700 space-y-1 leading-relaxed">
                        <strong className="block text-blue-700 font-extrabold">
                          Lời giải:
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

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white border border-slate-200 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Sửa lại nội dung
              </button>
              <button
                type="button"
                onClick={handleSaveExam}
                disabled={importing}
                className="shine inline-flex items-center gap-2 h-12 px-7 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-sm shadow-soft hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {importing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{importing ? "Đang lưu..." : "Lưu đề thi lên hệ thống"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
