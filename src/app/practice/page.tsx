"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Star,
  SlidersHorizontal,
  XCircle,
  Bookmark,
  History,
  Sparkles,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  X,
  ArrowLeft,
  ArrowRight,
  Plus,
  Layers,
  Filter,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  listPracticeBanks,
  listUserPracticeProgress,
  savePracticeUserProgress,
} from "@/lib/firestore-service";
import { SubjectIcon } from "@/components/SubjectIcon";
import { LatexRenderer } from "@/components/LatexRenderer";
import { SUBJECT_NAMES } from "@/lib/constants";
import { recordDailyActivity } from "@/lib/study-activity";
import { cn } from "@/lib/utils";
import type {
  ExamQuestion,
  PracticeBank,
  PracticeTopic,
  PracticeUserProgress,
} from "@/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function IntensivePracticePage() {
  const { user, isAdmin } = useAuth();
  const [banks, setBanks] = useState<PracticeBank[]>([]);
  const [progressMap, setProgressMap] = useState<
    Record<string, PracticeUserProgress>
  >({});
  const [loading, setLoading] = useState(true);

  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [listTab, setListTab] = useState<"all" | "starred">("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [starredIds, setStarredIds] = useState<string[]>([]);
  const [collapsedChapters, setCollapsedChapters] = useState<
    Record<string, boolean>
  >({});

  // Interactive practice session state
  const [session, setSession] = useState<{
    title: string;
    bankId: string;
    questions: ExamQuestion[];
    idx: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const savedStars = JSON.parse(
          localStorage.getItem("fprep_starred_banks") || "[]"
        );
        if (Array.isArray(savedStars)) setStarredIds(savedStars);
      } catch {
        // Ignore
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [bankList, progList] = await Promise.all([
          listPracticeBanks(true),
          user ? listUserPracticeProgress(user.uid) : Promise.resolve([]),
        ]);
        if (!mounted) return;
        setBanks(bankList);
        if (bankList.length > 0) {
          setSelectedBankId((prev) => prev || bankList[0].id);
        }

        const pMap: Record<string, PracticeUserProgress> = {};
        if (user) {
          progList.forEach((p) => {
            pMap[p.bankId] = p;
          });
        } else if (typeof window !== "undefined") {
          try {
            const localProg = JSON.parse(
              localStorage.getItem("fprep_guest_practice") || "{}"
            );
            Object.assign(pMap, localProg);
          } catch {
            // Ignore
          }
        }
        setProgressMap(pMap);
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user]);

  const toggleStar = (bankId: string) => {
    setStarredIds((prev) => {
      const next = prev.includes(bankId)
        ? prev.filter((id) => id !== bankId)
        : [...prev, bankId];
      if (typeof window !== "undefined") {
        localStorage.setItem("fprep_starred_banks", JSON.stringify(next));
      }
      return next;
    });
  };

  const filteredBanks = useMemo(() => {
    return banks.filter((b) => {
      if (listTab === "starred" && !starredIds.includes(b.id)) return false;
      if (subjectFilter !== "all" && b.category !== subjectFilter) return false;
      return true;
    });
  }, [banks, listTab, starredIds, subjectFilter]);

  const activeBank = useMemo(
    () =>
      filteredBanks.find((b) => b.id === selectedBankId) ||
      filteredBanks[0] ||
      banks[0] ||
      null,
    [filteredBanks, banks, selectedBankId]
  );

  const activeProgress: PracticeUserProgress | null = activeBank
    ? progressMap[activeBank.id] || null
    : null;

  const totalAnsweredAllBanks = useMemo(() => {
    return Object.values(progressMap).reduce(
      (sum, p) => sum + Object.keys(p.records || {}).length,
      0
    );
  }, [progressMap]);

  // Compute bank stats
  const bankStats = useMemo(() => {
    if (!activeBank) {
      return {
        total: 0,
        answered: 0,
        correct: 0,
        wrongQuestions: [] as ExamQuestion[],
        bookmarkedQuestions: [] as ExamQuestion[],
        unansweredQuestions: [] as ExamQuestion[],
        allQuestions: [] as ExamQuestion[],
        accuracyPct: 0,
        donePct: 0,
      };
    }
    const allQuestions = activeBank.topics.flatMap((t) => t.questions || []);
    const records = activeProgress?.records || {};
    const bookmarkedSet = new Set(activeProgress?.bookmarkedIds || []);

    let answered = 0;
    let correct = 0;
    const wrongQuestions: ExamQuestion[] = [];
    const bookmarkedQuestions: ExamQuestion[] = [];
    const unansweredQuestions: ExamQuestion[] = [];

    allQuestions.forEach((q) => {
      const rec = records[q.id];
      if (rec) {
        answered += 1;
        if (rec.isCorrect) correct += 1;
        else wrongQuestions.push(q);
      } else {
        unansweredQuestions.push(q);
      }
      if (bookmarkedSet.has(q.id)) bookmarkedQuestions.push(q);
    });

    const total = allQuestions.length;
    return {
      total,
      answered,
      correct,
      wrongQuestions,
      bookmarkedQuestions,
      unansweredQuestions,
      allQuestions,
      accuracyPct: answered > 0 ? Math.round((correct / answered) * 100) : 0,
      donePct: total > 0 ? Math.round((answered / total) * 100) : 0,
    };
  }, [activeBank, activeProgress]);

  // Group topics by chapter
  const groupedChapters = useMemo(() => {
    if (!activeBank) return [];
    const map = new Map<string, PracticeTopic[]>();
    activeBank.topics.forEach((t) => {
      const ch = t.chapterTitle?.trim() || "Chuyên đề chung";
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch)!.push(t);
    });
    return Array.from(map.entries());
  }, [activeBank]);

  // Priority suggestions (unattempted or lowest accuracy topics)
  const priorityTopics = useMemo(() => {
    if (!activeBank) return [];
    const records = activeProgress?.records || {};
    return activeBank.topics
      .filter((t) => (t.questions?.length || 0) > 0)
      .map((t) => {
        const qs = t.questions || [];
        let done = 0;
        let right = 0;
        qs.forEach((q) => {
          if (records[q.id]) {
            done += 1;
            if (records[q.id].isCorrect) right += 1;
          }
        });
        const acc = done > 0 ? Math.round((right / done) * 100) : -1;
        return { topic: t, total: qs.length, done, acc };
      })
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 3);
  }, [activeBank, activeProgress]);

  // Persist user progress helper
  const updateBankProgress = async (
    bankId: string,
    updater: (prev: PracticeUserProgress) => PracticeUserProgress
  ) => {
    const uid = user?.uid || "guest";
    const base: PracticeUserProgress = progressMap[bankId] || {
      id: `${uid}_${bankId}`,
      userId: uid,
      bankId,
      records: {},
      bookmarkedIds: [],
      updatedAt: Date.now(),
    };
    const next = updater({ ...base, updatedAt: Date.now() });

    setProgressMap((prev) => {
      const updatedMap = { ...prev, [bankId]: next };
      if (!user && typeof window !== "undefined") {
        localStorage.setItem("fprep_guest_practice", JSON.stringify(updatedMap));
      }
      return updatedMap;
    });

    if (user) {
      recordDailyActivity(user.uid, 1);
      try {
        await savePracticeUserProgress(next);
      } catch (err) {
        console.error("Failed to save practice progress:", err);
      }
    }
  };

  const handleAnswerInSession = (question: ExamQuestion, optionIdx: number) => {
    if (!session) return;
    const isCorrect = optionIdx === question.correctIndex;
    updateBankProgress(session.bankId, (prev) => ({
      ...prev,
      records: {
        ...prev.records,
        [question.id]: {
          answeredIndex: optionIdx,
          isCorrect,
          updatedAt: Date.now(),
        },
      },
    }));
  };

  const handleToggleBookmark = (questionId: string) => {
    if (!session) return;
    updateBankProgress(session.bankId, (prev) => {
      const exists = prev.bookmarkedIds.includes(questionId);
      return {
        ...prev,
        bookmarkedIds: exists
          ? prev.bookmarkedIds.filter((id) => id !== questionId)
          : [...prev.bookmarkedIds, questionId],
      };
    });
  };

  const startSession = (title: string, questions: ExamQuestion[]) => {
    if (!activeBank || questions.length === 0) return;
    setSession({
      title,
      bankId: activeBank.id,
      questions,
      idx: 0,
    });
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 h-[520px] rounded-3xl bg-white border border-slate-200 animate-pulse" />
        <div className="lg:col-span-8 h-[520px] rounded-3xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (banks.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-14 text-center space-y-4 shadow-soft">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <Layers className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Kho luyện tập tăng cường
        </h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Chưa có kho luyện tập nào được tạo. Admin có thể tạo kho câu hỏi theo từng môn và từng chuyên đề để học sinh luyện tập mỗi ngày.
        </p>
        {isAdmin && (
          <Link
            href="/admin/practice"
            className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-glow hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Tạo kho luyện tập đầu tiên
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT SIDEBAR: KHO LUYỆN TẬP TĂNG CƯỜNG */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white rounded-3xl border border-slate-200/80 p-4 shadow-soft space-y-4">
          <div className="flex items-start justify-between gap-2 px-1">
            <div>
              <h1 className="font-display font-bold text-base text-slate-900">
                Kho luyện tập tăng cường
              </h1>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                {banks.length} kho · Đã làm {totalAnsweredAllBanks} câu
              </p>
            </div>
            {isAdmin && (
              <Link
                href="/admin/practice"
                title="Quản lý kho luyện tập"
                className="p-2 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
              >
                <Plus className="w-4 h-4" />
              </Link>
            )}
          </div>

          {/* Filter Tabs + Subject Dropdown */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 text-xs font-bold">
              <button
                type="button"
                onClick={() => setListTab("all")}
                className={cn(
                  "px-3 py-1.5 rounded-lg cursor-pointer transition-colors",
                  listTab === "all"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600"
                )}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setListTab("starred")}
                className={cn(
                  "px-3 py-1.5 rounded-lg cursor-pointer transition-colors",
                  listTab === "starred"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600"
                )}
              >
                Quan tâm
              </button>
            </div>

            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="pl-7 pr-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">Môn</option>
                {SUBJECT_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Banks List */}
          <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-0.5">
            {filteredBanks.map((bank) => {
              const isSelected = activeBank?.id === bank.id;
              const prog = progressMap[bank.id];
              const doneCount = Object.keys(prog?.records || {}).length;
              const totalCount =
                bank.totalQuestions ||
                bank.topics.reduce((s, t) => s + (t.questions?.length || 0), 0);
              const pct =
                totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
              const isStarred = starredIds.includes(bank.id);

              return (
                <div
                  key={bank.id}
                  onClick={() => setSelectedBankId(bank.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setSelectedBankId(bank.id);
                  }}
                  className={cn(
                    "group relative flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer",
                    isSelected
                      ? "bg-indigo-50/80 border-indigo-300 shadow-xs"
                      : "bg-white border-slate-200/70 hover:bg-slate-50"
                  )}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-full bg-indigo-600" />
                  )}
                  <SubjectIcon subject={bank.category} size="md" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-sm font-bold truncate",
                        isSelected ? "text-indigo-700" : "text-slate-900"
                      )}
                    >
                      {bank.title}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-semibold text-slate-500">
                      <span>
                        Đã làm {doneCount}/{totalCount} · {pct}%
                      </span>
                      {bank.allowGuestAccess && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                          Free
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStar(bank.id);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 cursor-pointer"
                    title="Quan tâm"
                  >
                    <Star
                      className={cn(
                        "w-4 h-4",
                        isStarred && "fill-amber-400 text-amber-400"
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT WORKSPACE: ACTIVE BANK DETAILS */}
        {activeBank && (
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            {/* Header Card with 4 Big KPIs */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-soft space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <SubjectIcon subject={activeBank.category} size="lg" />
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 truncate">
                      {activeBank.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                        {activeBank.gradeLabel
                          ? `${activeBank.gradeLabel} · ${activeBank.category}`
                          : activeBank.category}
                      </span>
                      {activeBank.description && (
                        <span className="text-xs text-slate-500 truncate">
                          {activeBank.description}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4 Big Right Stats */}
                <div className="grid grid-cols-4 gap-4 sm:gap-6 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                  <div className="text-center">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Tổng câu
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                      {bankStats.total}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Đã làm
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                      {bankStats.answered}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Tỉ lệ đúng
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-emerald-600 tabular-nums">
                      {bankStats.accuracyPct}%
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Tiến độ
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-indigo-600 tabular-nums">
                      {bankStats.donePct}%
                    </p>
                  </div>
                </div>
              </div>

              {/* 5 Colored Quick Action Tiles (inspired by Screenshot 2) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                <button
                  type="button"
                  disabled={bankStats.allQuestions.length === 0}
                  onClick={() =>
                    startSession(
                      `Luyện tập ngẫu nhiên — ${activeBank.title}`,
                      [...bankStats.allQuestions]
                        .sort(() => Math.random() - 0.5)
                        .slice(0, 15)
                    )
                  }
                  className="text-left p-3.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 transition-all cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs">
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span className="truncate">Luyện tập tùy chỉnh</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">
                    Trộn nhanh {Math.min(15, bankStats.total)} câu
                  </p>
                </button>

                <button
                  type="button"
                  disabled={bankStats.wrongQuestions.length === 0}
                  onClick={() =>
                    startSession(
                      `Ôn lại câu làm sai — ${activeBank.title}`,
                      bankStats.wrongQuestions
                    )
                  }
                  className="text-left p-3.5 rounded-2xl bg-rose-50/70 hover:bg-rose-100/70 border border-rose-200/70 transition-all cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-rose-700 font-bold text-xs">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">Bài làm sai</span>
                  </div>
                  <p className="text-[11px] text-rose-600/80 mt-1">
                    {bankStats.wrongQuestions.length} câu cần làm lại
                  </p>
                </button>

                <button
                  type="button"
                  disabled={bankStats.bookmarkedQuestions.length === 0}
                  onClick={() =>
                    startSession(
                      `Câu hỏi đã lưu — ${activeBank.title}`,
                      bankStats.bookmarkedQuestions
                    )
                  }
                  className="text-left p-3.5 rounded-2xl bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200/70 transition-all cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                    <Bookmark className="w-4 h-4 shrink-0" />
                    <span className="truncate">Bài đã lưu</span>
                  </div>
                  <p className="text-[11px] text-amber-700/80 mt-1">
                    {bankStats.bookmarkedQuestions.length} câu đã lưu
                  </p>
                </button>

                <button
                  type="button"
                  disabled={bankStats.unansweredQuestions.length === 0}
                  onClick={() =>
                    startSession(
                      `Câu chưa làm — ${activeBank.title}`,
                      bankStats.unansweredQuestions.slice(0, 20)
                    )
                  }
                  className="text-left p-3.5 rounded-2xl bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-200/70 transition-all cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="truncate">Câu chưa làm</span>
                  </div>
                  <p className="text-[11px] text-indigo-600/80 mt-1">
                    Còn {bankStats.unansweredQuestions.length} câu mới
                  </p>
                </button>

                <Link
                  href="/report"
                  className="text-left p-3.5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200/70 transition-all"
                >
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <History className="w-4 h-4 shrink-0" />
                    <span className="truncate">Báo cáo học tập</span>
                  </div>
                  <p className="text-[11px] text-emerald-700/80 mt-1">
                    Xem thống kê chi tiết
                  </p>
                </Link>
              </div>
            </div>

            {/* Bottom 2-Column Area: Topics Table + Priority Suggestions */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Topics Tree Table */}
              <div className="xl:col-span-8 bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-soft">
                <div className="bg-indigo-600 text-white px-5 py-3.5 grid grid-cols-12 text-xs font-bold">
                  <span className="col-span-6">Nội dung chuyên đề</span>
                  <span className="col-span-2 text-center">Tổng câu</span>
                  <span className="col-span-2 text-center">Đã làm</span>
                  <span className="col-span-2 text-right">Thao tác</span>
                </div>

                {groupedChapters.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">
                    Kho này chưa có chuyên đề nào.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {groupedChapters.map(([chapter, topics]) => {
                      const isCollapsed = collapsedChapters[chapter];
                      const chapterTotal = topics.reduce(
                        (s, t) => s + (t.questions?.length || 0),
                        0
                      );
                      const records = activeProgress?.records || {};
                      const chapterDone = topics.reduce(
                        (s, t) =>
                          s +
                          (t.questions || []).filter((q) => records[q.id])
                            .length,
                        0
                      );

                      return (
                        <div key={chapter}>
                          {/* Chapter Row */}
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedChapters((prev) => ({
                                ...prev,
                                [chapter]: !prev[chapter],
                              }))
                            }
                            className="w-full px-5 py-3.5 bg-slate-50/80 hover:bg-slate-100/70 grid grid-cols-12 items-center text-left transition-colors cursor-pointer"
                          >
                            <span className="col-span-6 flex items-center gap-2 font-bold text-sm text-slate-900">
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">{chapter}</span>
                            </span>
                            <span className="col-span-2 text-center text-xs font-extrabold text-slate-700">
                              {chapterTotal}
                            </span>
                            <span className="col-span-2 text-center text-xs font-bold text-indigo-600">
                              {chapterDone}
                            </span>
                            <span className="col-span-2" />
                          </button>

                          {/* Topic Rows */}
                          {!isCollapsed &&
                            topics.map((topic) => {
                              const qs = topic.questions || [];
                              const done = qs.filter((q) => records[q.id]).length;
                              const right = qs.filter(
                                (q) => records[q.id]?.isCorrect
                              ).length;
                              const acc =
                                done > 0
                                  ? Math.round((right / done) * 100)
                                  : null;

                              return (
                                <div
                                  key={topic.id}
                                  className="px-5 py-3.5 grid grid-cols-12 items-center hover:bg-indigo-50/30 transition-colors border-t border-slate-100"
                                >
                                  <div className="col-span-6 pl-6 pr-2">
                                    <p className="text-sm font-medium text-slate-800">
                                      {topic.title}
                                    </p>
                                    {acc !== null && (
                                      <p className="text-[11px] font-bold text-emerald-600 mt-0.5">
                                        Đúng {acc}%
                                      </p>
                                    )}
                                  </div>
                                  <span className="col-span-2 text-center text-xs font-bold text-slate-600">
                                    {qs.length}
                                  </span>
                                  <span className="col-span-2 text-center text-xs font-bold text-slate-600">
                                    {done}
                                  </span>
                                  <div className="col-span-2 text-right">
                                    <button
                                      type="button"
                                      disabled={qs.length === 0}
                                      onClick={() =>
                                        startSession(topic.title, qs)
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-40"
                                    >
                                      Luyện tập
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Column: Gợi ý ưu tiên luyện tập */}
              <div className="xl:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900">
                      Gợi ý ưu tiên luyện tập
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Chủ đề bạn chưa làm hoặc tỉ lệ đúng thấp.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[11px] font-bold shrink-0">
                    {priorityTopics.length} chủ đề
                  </span>
                </div>

                {priorityTopics.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Chưa có chủ đề nào để gợi ý.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {priorityTopics.map(({ topic, total, done, acc }) => (
                      <div
                        key={topic.id}
                        className="p-3.5 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 hover:border-indigo-200 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2">
                            {topic.title}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 mt-1">
                            Đã làm {done}/{total} · Đúng{" "}
                            {acc >= 0 ? `${acc}%` : "—"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            startSession(topic.title, topic.questions)
                          }
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white font-bold text-xs shrink-0 transition-colors cursor-pointer"
                        >
                          Luyện tập
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* INTERACTIVE PRACTICE SESSION MODAL */}
      {session && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            {(() => {
              const q = session.questions[session.idx];
              const prog = progressMap[session.bankId];
              const record = prog?.records?.[q.id];
              const isBookmarked = prog?.bookmarkedIds?.includes(q.id);

              return (
                <>
                  <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 z-10">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        Luyện tập tăng cường · Câu {session.idx + 1}/
                        {session.questions.length}
                      </p>
                      <h3 className="font-display font-bold text-base text-slate-900 truncate">
                        {session.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(q.id)}
                        className={cn(
                          "p-2 rounded-xl border transition-colors cursor-pointer",
                          isBookmarked
                            ? "bg-amber-50 border-amber-300 text-amber-600"
                            : "bg-white border-slate-200 text-slate-400 hover:text-amber-600"
                        )}
                        title="Lưu câu hỏi"
                      >
                        <Bookmark
                          className={cn("w-4 h-4", isBookmarked && "fill-amber-500")}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSession(null)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 space-y-5">
                    <div className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                      <LatexRenderer content={q.text} />
                    </div>

                    <div className="space-y-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = record?.answeredIndex === optIdx;
                        const isRight = optIdx === q.correctIndex;
                        const showFeedback = Boolean(record);

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleAnswerInSession(q, optIdx)}
                            className={cn(
                              "w-full text-left p-4 rounded-2xl border-2 flex items-start gap-3 transition-all cursor-pointer",
                              showFeedback && isRight
                                ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-bold"
                                : showFeedback && isPicked && !isRight
                                ? "bg-rose-50 border-rose-400 text-rose-900"
                                : "bg-white border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 text-slate-800"
                            )}
                          >
                            <span
                              className={cn(
                                "w-7 h-7 rounded-lg font-extrabold text-xs flex items-center justify-center shrink-0",
                                showFeedback && isRight
                                  ? "bg-emerald-600 text-white"
                                  : showFeedback && isPicked && !isRight
                                  ? "bg-rose-500 text-white"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              {LETTERS[optIdx]}
                            </span>
                            <span className="flex-1 text-sm sm:text-base pt-0.5">
                              <LatexRenderer content={opt} inline />
                            </span>
                            {showFeedback && isRight && (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {record && q.explanation && (
                      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-sm text-slate-800">
                        <strong className="text-indigo-700 block mb-1">
                          Giải thích chi tiết:
                        </strong>
                        <p className="whitespace-pre-line">{q.explanation}</p>
                      </div>
                    )}

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        disabled={session.idx === 0}
                        onClick={() =>
                          setSession((s) =>
                            s ? { ...s, idx: Math.max(0, s.idx - 1) } : null
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Câu trước
                      </button>

                      {session.idx < session.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSession((s) =>
                              s
                                ? {
                                    ...s,
                                    idx: Math.min(
                                      s.questions.length - 1,
                                      s.idx + 1
                                    ),
                                  }
                                : null
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 cursor-pointer"
                        >
                          Câu tiếp theo
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSession(null)}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Hoàn thành
                        </button>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
