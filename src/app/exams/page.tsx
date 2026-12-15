"use client";

import React, { useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  FileCheck2,
  Zap,
  Sparkles,
  Plus,
  Clock,
  CheckCircle2,
  CalendarDays,
} from "lucide-react";
import { listExams, listUserExamAttempts } from "@/lib/firestore-service";
import type { Exam, ExamAttempt } from "@/types";
import { ExamCard } from "@/components/ExamCard";
import { SubjectFilterBar } from "@/components/SubjectFilterBar";
import { EXAM_PERIODS } from "@/lib/constants";
import {
  buildExamAttemptSummaryMap,
  readGuestExamAttempts,
} from "@/lib/exam-stats";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

type ExamFilter = "all" | "guest";

function ExamsPageInner() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject") || "all";
  const initialPeriod = searchParams.get("period") || "all";

  const { user, isAdmin } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ExamFilter>("all");
  const [subject, setSubject] = useState(initialSubject);
  const [period, setPeriod] = useState(initialPeriod);

  useEffect(() => {
    listExams(true)
      .then((all) => {
        // Hide exams that belong to a course from the standalone Luyện đề catalog
        setExams(all.filter((e) => e.isStandalone !== false && !e.courseId));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      listUserExamAttempts(user.uid)
        .then(setAttempts)
        .catch(() => setAttempts([]));
    } else {
      setAttempts(readGuestExamAttempts());
    }
  }, [user]);

  const attemptSummaryMap = useMemo(
    () => buildExamAttemptSummaryMap(attempts),
    [attempts]
  );

  const subjectCounts = useMemo(() => {
    const map: Record<string, number> = {};
    exams.forEach((e) => {
      const key = e.category || "Tổng hợp";
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [exams]);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>(EXAM_PERIODS);
    exams.forEach((e) => {
      if (e.examPeriod) set.add(e.examPeriod);
    });
    return Array.from(set);
  }, [exams]);

  const filtered = useMemo(() => {
    return exams.filter((e) => {
      if (filter === "guest" && !e.allowGuestAccess) return false;
      if (subject !== "all" && (e.category || "Tổng hợp") !== subject) {
        return false;
      }
      if (period !== "all" && e.examPeriod !== period) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.description?.toLowerCase().includes(q) ||
          e.category?.toLowerCase().includes(q) ||
          e.examPeriod?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [exams, filter, subject, period, search]);

  const tabs: { key: ExamFilter; label: string }[] = [
    { key: "all", label: "Tất cả đề luyện" },
    { key: "guest", label: "Làm ngay không cần ĐN" },
  ];

  return (
    <div className="space-y-6">
      {/* Compact, Crisp Emerald Banner */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white p-6 sm:p-8 shadow-[0_18px_44px_-16px_rgba(5,150,105,0.38)]">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-35" />
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-xs font-bold">
              <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>Chấm điểm tự động theo thang điểm chuẩn</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              Kho Đề Thi & Luyện Đề Trực Tuyến
            </h1>
            <p className="text-emerald-50 text-sm sm:text-base leading-relaxed">
              Lọc nhanh theo môn học và kì kiểm tra (15 phút, 1 tiết, Giữa kì, Cuối kì, THPT Quốc Gia...) — làm ngay không cần đăng nhập.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1 text-xs font-bold text-emerald-50">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/15">
                <FileCheck2 className="w-3.5 h-3.5" />
                {exams.length} đề thi
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/15">
                <Clock className="w-3.5 h-3.5" />
                Đếm ngược chuẩn phòng thi
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/15">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Xem lời giải chi tiết
              </span>
            </div>
          </div>

          <div className="w-full lg:w-96 space-y-2.5">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên đề thi, môn học, kì thi..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg shadow-emerald-950/15 focus:outline-none focus:ring-4 focus:ring-white/30"
              />
            </div>
            {isAdmin && (
              <Link
                href="/admin/exams"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 text-white font-bold text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo đề thi mới (Admin)</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Subject Filter Chips + Period & Type Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Lọc theo môn học
          </p>
          <SubjectFilterBar
            selected={subject}
            onSelect={setSubject}
            counts={subjectCounts}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const active = filter === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer",
                    active
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                  )}
                >
                  {t.key === "guest" && <Zap className="w-3.5 h-3.5" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-amber-500 shrink-0" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Tất cả kì kiểm tra</option>
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-88 rounded-3xl bg-white border border-slate-200/80 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              attemptSummary={attemptSummaryMap.get(exam.id)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 text-emerald-500 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-extrabold text-slate-900">
              Chưa có đề thi phù hợp
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Thử chọn môn học khác, kì kiểm tra khác hoặc đặt lại bộ lọc.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {(search || filter !== "all" || subject !== "all" || period !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                  setSubject("all");
                  setPeriod("all");
                }}
                className="px-5 py-3 rounded-xl bg-slate-100 text-slate-800 font-bold text-sm hover:bg-slate-200 cursor-pointer"
              >
                Đặt lại bộ lọc
              </button>
            )}
            {isAdmin && (
              <Link
                href="/admin/exams"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-sm shadow-sm hover:from-emerald-700 hover:to-teal-700"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo đề thi mới</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      }
    >
      <ExamsPageInner />
    </Suspense>
  );
}
