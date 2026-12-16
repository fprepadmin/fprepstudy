"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Flame,
  Zap,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  ArrowRight,
  ArrowLeft,
  LayoutGrid,
  X,
  RotateCcw,
  Trophy,
  Sparkles,
  LogOut,
  Check,
  AlertCircle,
} from "lucide-react";
import { LatexRenderer } from "@/components/LatexRenderer";
import { formatScoreNumber } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Exam, ExamQuestion, QuestionType } from "@/types";

interface QuizizzReviewModeProps {
  exam: Exam;
  onExit: () => void;
  onComplete?: () => void;
}

type QuizizzAnswer =
  | { kind: "multiple_choice"; choiceIndex: number; isCorrect: boolean }
  | {
      kind: "true_false";
      tfAnswers: Record<string, boolean>;
      matched: number;
      total: number;
      isCorrect: boolean;
    }
  | { kind: "short_answer"; text: string; isCorrect: boolean };

const LETTERS = ["A", "B", "C", "D", "E", "F"];

const QUIZIZZ_TILE_THEMES = [
  {
    idle: "border-sky-200 bg-sky-50/70 hover:bg-sky-100/80 hover:border-sky-400 text-slate-900",
    badge: "bg-sky-600 text-white",
  },
  {
    idle: "border-teal-200 bg-teal-50/70 hover:bg-teal-100/80 hover:border-teal-400 text-slate-900",
    badge: "bg-teal-600 text-white",
  },
  {
    idle: "border-amber-200 bg-amber-50/70 hover:bg-amber-100/80 hover:border-amber-400 text-slate-900",
    badge: "bg-amber-500 text-white",
  },
  {
    idle: "border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 hover:border-rose-400 text-slate-900",
    badge: "bg-rose-500 text-white",
  },
];

function normalizeShort(s: string): string {
  return s.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
}

function checkShortCorrect(q: ExamQuestion, raw: string): boolean {
  const norm = normalizeShort(raw);
  if (!norm) return false;
  const accepted = [
    q.shortAnswerCorrect || "",
    ...(q.shortAnswerAccepted || []),
  ]
    .map(normalizeShort)
    .filter(Boolean);
  return accepted.includes(norm);
}

let sharedAudioCtx: AudioContext | null = null;

/** Synthesize crisp lightweight feedback sounds with a single reused Web AudioContext (zero click lag). */
function playQuizizzSound(type: "correct" | "wrong" | "streak" | "finish") {
  if (typeof window === "undefined") return;
  queueMicrotask(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume().catch(() => {});
      }
      const ctx = sharedAudioCtx;
      const now = ctx.currentTime;

      const beep = (freq: number, start: number, dur: number, vol = 0.08) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === "wrong" ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(vol, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      };

      if (type === "correct") {
        beep(523.25, 0, 0.11);
        beep(659.25, 0.08, 0.16);
      } else if (type === "streak") {
        beep(523.25, 0, 0.09);
        beep(659.25, 0.07, 0.09);
        beep(783.99, 0.14, 0.11);
        beep(1046.5, 0.22, 0.2);
      } else if (type === "wrong") {
        beep(240, 0, 0.14, 0.06);
        beep(185, 0.1, 0.18, 0.06);
      } else if (type === "finish") {
        beep(523.25, 0, 0.11);
        beep(659.25, 0.11, 0.11);
        beep(783.99, 0.22, 0.11);
        beep(1046.5, 0.33, 0.26);
      }
    } catch {
      // Ignore audio errors if blocked by autoplay policy
    }
  });
}

export function QuizizzReviewMode({
  exam,
  onExit,
  onComplete,
}: QuizizzReviewModeProps) {
  // Filter OUT essay questions — keep ONLY multiple_choice, true_false, short_answer
  const baseQuestions = useMemo(
    () =>
      (exam.questions || []).filter(
        (q) => (q.type || "multiple_choice") !== "essay"
      ),
    [exam.questions]
  );

  const skippedEssayCount = (exam.questions?.length || 0) - baseQuestions.length;

  const [activeQuestions, setActiveQuestions] =
    useState<ExamQuestion[]>(baseQuestions);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuizizzAnswer>>({});
  const [tempTF, setTempTF] = useState<Record<string, boolean>>({});
  const [tempShort, setTempShort] = useState("");

  // Gamification
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [xp, setXp] = useState(0);
  const [lastEarnedXp, setLastEarnedXp] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [finished, setFinished] = useState(false);

  const bodyRef = useRef<HTMLDivElement>(null);

  const q = activeQuestions[currentIdx];
  const qType: QuestionType = q?.type || "multiple_choice";
  const currentAns = q ? answers[q.id] : undefined;
  const isAnswered = Boolean(currentAns);

  // Sync temporary inputs ONLY when switching to a different question (never on answer click)
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    if (!q) return;
    const existing = answersRef.current[q.id];
    if (existing?.kind === "true_false") {
      setTempTF(existing.tfAnswers);
    } else {
      setTempTF({});
    }
    if (existing?.kind === "short_answer") {
      setTempShort(existing.text);
    } else {
      setTempShort("");
    }
    setLastEarnedXp(null);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [currentIdx, q?.id]);

  // Smooth scroll down to reveal explanation ONLY if explanation exists
  useEffect(() => {
    if (isAnswered && q?.explanation && bodyRef.current) {
      const raf = requestAnimationFrame(() => {
        bodyRef.current?.scrollTo({
          top: bodyRef.current.scrollHeight,
          behavior: "smooth",
        });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isAnswered, q?.explanation]);

  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    activeQuestions.forEach((item) => {
      const a = answers[item.id];
      if (!a) return;
      if (a.isCorrect) correct += 1;
      else wrong += 1;
    });
    return {
      correct,
      wrong,
      answered: correct + wrong,
      total: activeQuestions.length,
    };
  }, [activeQuestions, answers]);

  const recordAnswer = (answer: QuizizzAnswer) => {
    if (!q || isAnswered) return;
    setAnswers((prev) => ({ ...prev, [q.id]: answer }));

    if (answer.isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      const gained = 100 + (nextStreak > 1 ? (nextStreak - 1) * 20 : 0);
      setXp((prev) => prev + gained);
      setLastEarnedXp(gained);
      if (soundOn) {
        playQuizizzSound(nextStreak >= 3 ? "streak" : "correct");
      }
    } else {
      setStreak(0);
      setLastEarnedXp(0);
      if (soundOn) playQuizizzSound("wrong");
    }
  };

  const handlePickMC = (optIdx: number) => {
    if (!q || isAnswered) return;
    recordAnswer({
      kind: "multiple_choice",
      choiceIndex: optIdx,
      isCorrect: optIdx === q.correctIndex,
    });
  };

  const handleCheckTF = () => {
    if (!q || isAnswered) return;
    const stmts = q.statements || [];
    let matched = 0;
    stmts.forEach((st) => {
      if (tempTF[st.id] === st.isCorrect) matched += 1;
    });
    const isCorrect = stmts.length > 0 && matched === stmts.length;
    recordAnswer({
      kind: "true_false",
      tfAnswers: { ...tempTF },
      matched,
      total: stmts.length,
      isCorrect,
    });
  };

  const handleCheckShort = () => {
    if (!q || isAnswered || !tempShort.trim()) return;
    recordAnswer({
      kind: "short_answer",
      text: tempShort.trim(),
      isCorrect: checkShortCorrect(q, tempShort.trim()),
    });
  };

  const handleNext = () => {
    if (currentIdx < activeQuestions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      if (soundOn) playQuizizzSound("finish");
      setFinished(true);
      onComplete?.();
    }
  };

  // Keyboard shortcuts: 1-4 for MC, Enter/Right for next once answered
  const keyStateRef = useRef({
    finished,
    q,
    isAnswered,
    qType,
    currentIdx,
    handlePickMC,
    handleNext,
  });
  keyStateRef.current = {
    finished,
    q,
    isAnswered,
    qType,
    currentIdx,
    handlePickMC,
    handleNext,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = keyStateRef.current;
      if (s.finished || !s.q) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (
        !s.isAnswered &&
        s.qType === "multiple_choice" &&
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        if (idx < s.q.options.length) {
          e.preventDefault();
          s.handlePickMC(idx);
        }
      } else if (s.isAnswered && (e.key === "Enter" || e.key === "ArrowRight")) {
        e.preventDefault();
        s.handleNext();
      } else if (e.key === "ArrowLeft" && s.currentIdx > 0) {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleRestartAll = () => {
    setActiveQuestions(baseQuestions);
    setAnswers({});
    setCurrentIdx(0);
    setStreak(0);
    setMaxStreak(0);
    setXp(0);
    setFinished(false);
  };

  const handleRetryWrong = () => {
    const wrongOnes = activeQuestions.filter(
      (item) => answers[item.id] && !answers[item.id].isCorrect
    );
    if (wrongOnes.length === 0) return;
    setActiveQuestions(wrongOnes);
    setAnswers({});
    setCurrentIdx(0);
    setStreak(0);
    setFinished(false);
  };

  // Empty guard if exam only had essay questions
  if (baseQuestions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 text-center space-y-4 shadow-2xl">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            Đề này chỉ có câu Tự luận
          </h2>
          <p className="text-sm text-slate-600">
            Chế độ Ôn tập kiểu Quizizz chỉ hỗ trợ 3 dạng chấm tức thì (Trắc nghiệm 4 phương án, Đúng/Sai và Trả lời ngắn). Hãy dùng chế độ <strong>Làm đề thi</strong> để làm bài tự luận nhé!
          </p>
          <button
            type="button"
            onClick={onExit}
            className="w-full py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
          >
            Quay lại đề thi
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // SUMMARY SCREEN (QUIZIZZ FINISH)
  // ==========================================
  if (finished) {
    const accuracy =
      stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    return (
      <div className="fixed inset-0 z-50 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white rounded-[2rem] max-w-xl w-full p-7 sm:p-10 text-center space-y-6 shadow-2xl border border-white/10 animate-fade-up">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30">
            <Trophy className="w-10 h-10" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              Hoàn thành phiên ôn tập Quizizz
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {accuracy >= 80
                ? "Quá xuất sắc luôn bạn ơi! 🔥"
                : accuracy >= 50
                ? "Làm rất tốt, cố thêm chút nữa nhé! 💪"
                : "Đừng nản, ôn lại các câu sai là lên tay ngay! 🚀"}
            </h2>
            <p className="text-sm text-slate-500">{exam.title}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] font-bold uppercase text-emerald-700">
                Độ chính xác
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {accuracy}%
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
              <p className="text-[11px] font-bold uppercase text-indigo-700">
                Điểm XP
              </p>
              <p className="text-2xl font-extrabold text-indigo-700 mt-1">
                {xp}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="text-[11px] font-bold uppercase text-amber-700">
                Chuỗi max
              </p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {maxStreak} 🔥
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-bold uppercase text-slate-600">
                Đúng / Sai
              </p>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">
                <span className="text-emerald-600">{stats.correct}</span>/
                <span className="text-rose-500">{stats.wrong}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {stats.wrong > 0 && (
              <button
                type="button"
                onClick={handleRetryWrong}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-sm shadow-md hover:brightness-105 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                <span>Ôn lại {stats.wrong} câu làm sai</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRestartAll}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Ôn lại từ đầu</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200 cursor-pointer"
            >
              <span>Quay lại đề</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(
    (stats.answered / Math.max(1, stats.total)) * 100
  );
  const tfStatements = q?.statements || [];
  const allTfPicked =
    tfStatements.length > 0 &&
    tfStatements.every((st) => tempTF[st.id] !== undefined);

  return (
    <div className="fixed inset-0 z-50 bg-[#18122b] flex flex-col h-screen w-screen overflow-hidden">
      {/* Quizizz Vibrant Dark Top HUD */}
      <header className="h-14 sm:h-[62px] shrink-0 bg-[#231942] border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/80 text-xs font-bold text-white transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Thoát</span>
          </button>

          <div className="min-w-0 hidden md:block">
            <p className="text-sm font-bold text-white truncate max-w-xs lg:max-w-md">
              {exam.title}
            </p>
            {skippedEssayCount > 0 && (
              <p className="text-[10px] font-semibold text-indigo-300">
                Chế độ Ôn tập Quizizz · Đã ẩn {skippedEssayCount} câu tự luận
              </p>
            )}
          </div>
        </div>

        {/* Center Gamification Pills */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Streak Flame */}
          <div
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border transition-all",
              streak >= 3
                ? "bg-gradient-to-r from-amber-500 to-orange-500 border-amber-300 text-white shadow-md shadow-orange-500/30 animate-pulse"
                : streak > 0
                ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                : "bg-white/5 border-white/10 text-slate-300"
            )}
          >
            <Flame className="w-4 h-4 fill-current" />
            <span>{streak}</span>
          </div>

          {/* XP Points */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs sm:text-sm font-extrabold">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
            <span>{xp} XP</span>
          </div>

          {/* Correct / Wrong */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-extrabold">
            <span className="text-emerald-400">✓ {stats.correct}</span>
            <span className="text-white/25">|</span>
            <span className="text-rose-400">✕ {stats.wrong}</span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            title={soundOn ? "Tắt âm thanh" : "Bật âm thanh"}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-white cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>
              {currentIdx + 1}/{stats.total}
            </span>
          </button>
        </div>
      </header>

      {/* Glowing Progress Bar */}
      <div className="h-1.5 w-full bg-white/10 shrink-0">
        <div
          className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Centered Quizizz Card Workspace (Zero Outer Scroll) */}
      <div className="flex-1 min-h-0 max-w-4xl w-full mx-auto p-3 sm:p-5 flex flex-col">
        <div className="flex-1 min-h-0 bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          {/* Card Top Bar */}
          <div className="shrink-0 px-5 sm:px-7 py-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-extrabold text-xs">
                Câu {currentIdx + 1} / {stats.total}
              </span>
              <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">
                {qType === "true_false"
                  ? "Đúng / Sai (chia đều)"
                  : qType === "short_answer"
                  ? "Trả lời ngắn"
                  : "Trắc nghiệm 4 phương án"}
              </span>
            </div>

            {isAnswered && currentAns && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold animate-fade-up",
                  currentAns.isCorrect
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-rose-100 text-rose-800"
                )}
              >
                {currentAns.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Chính xác!{lastEarnedXp ? ` +${lastEarnedXp} XP` : ""}
                  </>
                ) : currentAns.kind === "true_false" ? (
                  <>
                    <XCircle className="w-4 h-4" />
                    Đúng {currentAns.matched}/{currentAns.total} ý (
                    {formatScoreNumber(
                      (currentAns.matched / Math.max(1, currentAns.total)) *
                        100
                    )}
                    %)
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    Chưa chính xác
                  </>
                )}
              </span>
            )}
          </div>

          {/* Scrollable Card Inner Body */}
          <div
            ref={bodyRef}
            className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 sm:py-6 space-y-5"
          >
            {/* Question Prompt + Passage + Image */}
            <div className="space-y-3">
              {q.exerciseInstruction && (
                <div className="px-4 py-2 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs sm:text-sm italic font-semibold text-indigo-900">
                  <LatexRenderer content={q.exerciseInstruction} />
                </div>
              )}

              {q.passage && (
                <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-1.5 max-h-52 overflow-y-auto">
                  {q.passageTitle && (
                    <p className="text-sm font-extrabold text-amber-950 text-center">
                      {q.passageTitle}
                    </p>
                  )}
                  <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    <LatexRenderer content={q.passage} />
                  </div>
                  {q.passageAuthor && (
                    <p className="text-xs italic font-semibold text-slate-500 text-right">
                      — {q.passageAuthor}
                    </p>
                  )}
                </div>
              )}

              <div className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                <LatexRenderer content={q.text} />
              </div>

              {q.orderedSentences && q.orderedSentences.length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  {q.orderedSentences.map((item, sIdx) => (
                    <div
                      key={sIdx}
                      className="flex items-start gap-2 text-sm text-slate-800"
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
                    className="max-h-56 w-auto mx-auto object-contain"
                  />
                </div>
              )}
            </div>

            {/* FORMAT 1: QUIZIZZ 4-COLOR TILES (INSTANT FEEDBACK) */}
            {qType === "multiple_choice" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {q.options.map((opt, optIdx) => {
                  const theme =
                    QUIZIZZ_TILE_THEMES[optIdx % QUIZIZZ_TILE_THEMES.length];
                  const isRightOpt = optIdx === q.correctIndex;
                  const isPickedOpt =
                    currentAns?.kind === "multiple_choice" &&
                    currentAns.choiceIndex === optIdx;

                  let stateCls = theme.idle;
                  let badgeCls = theme.badge;
                  if (isAnswered) {
                    if (isRightOpt) {
                      stateCls =
                        "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400/30 shadow-sm";
                      badgeCls = "bg-emerald-600 text-white";
                    } else if (isPickedOpt) {
                      stateCls =
                        "border-rose-500 bg-rose-50 text-rose-950 ring-2 ring-rose-400/30";
                      badgeCls = "bg-rose-600 text-white";
                    } else {
                      stateCls =
                        "border-slate-200 bg-slate-50/50 text-slate-400 opacity-60";
                      badgeCls = "bg-slate-200 text-slate-500";
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handlePickMC(optIdx)}
                      className={cn(
                        "w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-all cursor-pointer disabled:cursor-default",
                        stateCls
                      )}
                    >
                      <span
                        className={cn(
                          "w-9 h-9 rounded-xl font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs",
                          badgeCls
                        )}
                      >
                        {isAnswered && isRightOpt ? (
                          <Check className="w-5 h-5" />
                        ) : isAnswered && isPickedOpt && !isRightOpt ? (
                          <X className="w-5 h-5" />
                        ) : (
                          LETTERS[optIdx] || optIdx + 1
                        )}
                      </span>
                      <span className="text-sm sm:text-base font-bold leading-snug flex-1">
                        <LatexRenderer content={opt} inline />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* FORMAT 2: TRUE / FALSE WITH INSTANT PER-STATEMENT CHECK */}
            {qType === "true_false" && (
              <div className="space-y-3">
                {tfStatements.map((st) => {
                  const picked = tempTF[st.id];
                  const isOk = isAnswered && picked === st.isCorrect;
                  const isWrong = isAnswered && picked !== st.isCorrect;

                  return (
                    <div
                      key={st.id}
                      className={cn(
                        "p-3.5 sm:p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all",
                        isOk
                          ? "border-emerald-400 bg-emerald-50/80"
                          : isWrong
                          ? "border-rose-300 bg-rose-50/80"
                          : "border-slate-200 bg-slate-50/60"
                      )}
                    >
                      <div className="flex items-start gap-2.5 flex-1">
                        <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                          {st.label})
                        </span>
                        <div className="text-sm sm:text-[15px] font-semibold text-slate-900 pt-0.5">
                          <LatexRenderer content={st.statement} inline />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isAnswered}
                          onClick={() =>
                            setTempTF((prev) => ({ ...prev, [st.id]: true }))
                          }
                          className={cn(
                            "px-4 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all cursor-pointer disabled:cursor-default",
                            picked === true
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "bg-white border-slate-200 text-slate-600 hover:border-emerald-300"
                          )}
                        >
                          Đúng
                        </button>
                        <button
                          type="button"
                          disabled={isAnswered}
                          onClick={() =>
                            setTempTF((prev) => ({ ...prev, [st.id]: false }))
                          }
                          className={cn(
                            "px-4 py-1.5 rounded-xl font-extrabold text-xs border-2 transition-all cursor-pointer disabled:cursor-default",
                            picked === false
                              ? "bg-rose-500 border-rose-500 text-white"
                              : "bg-white border-slate-200 text-slate-600 hover:border-rose-300"
                          )}
                        >
                          Sai
                        </button>
                        {isAnswered && (
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-extrabold",
                              st.isCorrect
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-800 text-white"
                            )}
                          >
                            ĐA: {st.isCorrect ? "Đúng" : "Sai"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {!isAnswered && (
                  <button
                    type="button"
                    disabled={!allTfPicked}
                    onClick={handleCheckTF}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 disabled:opacity-40 cursor-pointer shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Kiểm tra đáp án</span>
                  </button>
                )}
              </div>
            )}

            {/* FORMAT 3: SHORT ANSWER WITH INSTANT CHECK */}
            {qType === "short_answer" && (
              <div className="space-y-3 max-w-xl">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    disabled={isAnswered}
                    value={tempShort}
                    onChange={(e) => setTempShort(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !isAnswered && tempShort.trim()) {
                        e.preventDefault();
                        handleCheckShort();
                      }
                    }}
                    placeholder="Nhập câu trả lời ngắn của bạn rồi bấm Kiểm tra..."
                    className={cn(
                      "flex-1 px-4 py-3.5 rounded-2xl border-2 text-base font-extrabold focus:outline-none",
                      isAnswered && currentAns?.isCorrect
                        ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                        : isAnswered
                        ? "border-rose-400 bg-rose-50 text-rose-950"
                        : "border-amber-300 bg-amber-50/40 focus:bg-white focus:border-indigo-500 text-slate-900"
                    )}
                  />
                  {!isAnswered && (
                    <button
                      type="button"
                      disabled={!tempShort.trim()}
                      onClick={handleCheckShort}
                      className="px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-700 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Kiểm tra
                    </button>
                  )}
                </div>

                {isAnswered && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm">
                    <span className="font-bold text-emerald-800">
                      Đáp án chuẩn:{" "}
                    </span>
                    <strong className="font-mono text-emerald-950 bg-white px-2.5 py-0.5 rounded border border-emerald-200">
                      {q.shortAnswerCorrect}
                    </strong>
                  </div>
                )}
              </div>
            )}

            {/* INSTANT EXPLANATION BOX */}
            {isAnswered && q.explanation && (
              <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/80 border border-blue-200 text-sm text-blue-950 space-y-1 animate-fade-up">
                <p className="font-extrabold text-blue-800 text-xs uppercase tracking-wider">
                  Giải thích chi tiết
                </p>
                <div className="leading-relaxed whitespace-pre-line">
                  <LatexRenderer content={q.explanation} />
                </div>
              </div>
            )}
          </div>

          {/* Fixed Bottom Navigation */}
          <div className="shrink-0 px-5 sm:px-7 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-xs sm:text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            <span className="hidden md:inline text-[11px] font-semibold text-slate-400">
              {isAnswered
                ? "Nhấn Enter hoặc → để sang câu tiếp"
                : qType === "multiple_choice"
                ? "Phím 1–4 chọn đáp án ngay"
                : "Hoàn thành rồi bấm Kiểm tra"}
            </span>

            <button
              type="button"
              onClick={handleNext}
              className={cn(
                "inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm text-white shadow-xs cursor-pointer transition-all",
                isAnswered
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105"
                  : "bg-indigo-600 hover:bg-indigo-700"
              )}
            >
              <span>
                {currentIdx < activeQuestions.length - 1
                  ? isAnswered
                    ? "Câu tiếp theo"
                    : "Bỏ qua câu này"
                  : "Xem tổng kết"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Question Palette Slide-Over */}
      {paletteOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex justify-end">
          <div className="w-80 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900">
                Bảng câu hỏi ({stats.answered}/{stats.total})
              </h3>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-5 gap-2">
                {activeQuestions.map((item, idx) => {
                  const a = answers[item.id];
                  const isCurr = idx === currentIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setPaletteOpen(false);
                      }}
                      className={cn(
                        "h-10 rounded-xl font-extrabold text-xs border transition-all cursor-pointer",
                        isCurr
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : a?.isCorrect
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : a
                          ? "border-rose-300 bg-rose-50 text-rose-700"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      )}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setPaletteOpen(false);
                  setFinished(true);
                }}
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-extrabold text-xs cursor-pointer"
              >
                Kết thúc &amp; Xem tổng kết
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
