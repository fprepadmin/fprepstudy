"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Clock,
  FilePenLine,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  listAllExamAttempts,
  listUserExamAttempts,
  markAttemptGradeSeen,
} from "@/lib/firestore-service";
import { formatScoreNumber } from "@/lib/constants";
import { formatDateTime, cn } from "@/lib/utils";
import type { ExamAttempt } from "@/types";

export function NotificationBell() {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const all = await listAllExamAttempts();
        // Admin sees essay submissions needing review first, then recent graded ones
        const essayAttempts = all.filter(
          (a) =>
            a.hasEssay ||
            a.gradingStatus === "pending_review" ||
            (a.essayGrades && Object.keys(a.essayGrades).length > 0)
        );
        setItems(essayAttempts.slice(0, 12));
      } else {
        const mine = await listUserExamAttempts(user.uid);
        // Student sees graded essay attempts & pending essay attempts
        const relevant = mine.filter(
          (a) =>
            a.hasEssay ||
            a.gradingStatus === "graded" ||
            a.gradingStatus === "pending_review" ||
            (a.essayGrades && Object.keys(a.essayGrades).length > 0)
        );
        setItems(relevant.slice(0, 12));
      }
    } catch {
      // ignore quietly
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadNotifications();
    const interval = setInterval(loadNotifications, 45000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  if (!user) return null;

  const badgeCount = isAdmin
    ? items.filter((a) => a.gradingStatus !== "graded").length
    : items.filter(
        (a) => a.gradingStatus === "graded" && a.studentSeenGrade !== true
      ).length;

  const handleStudentOpen = async (a: ExamAttempt) => {
    setOpen(false);
    if (!isAdmin && a.gradingStatus === "graded" && a.studentSeenGrade !== true) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === a.id ? { ...item, studentSeenGrade: true } : item
        )
      );
      try {
        await markAttemptGradeSeen(a.id);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        className="relative w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer"
        aria-label="Thông báo chấm tự luận"
        title={isAdmin ? "Bài tự luận chờ chấm" : "Thông báo kết quả chấm bài"}
      >
        <Bell className="w-5 h-5" />
        {badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm ring-2 ring-white">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-50 animate-scale-in">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900">
                {isAdmin ? "Chấm bài tự luận" : "Thông báo kết quả chấm bài"}
              </h3>
              <p className="text-[11px] font-semibold text-slate-500">
                {isAdmin
                  ? badgeCount > 0
                    ? `${badgeCount} bài tự luận đang chờ chấm`
                    : "Tất cả bài tự luận đã được chấm"
                  : badgeCount > 0
                  ? `${badgeCount} bài mới đã được giáo viên chấm xong!`
                  : "Theo dõi tiến độ chấm bài tự luận của bạn"}
              </p>
            </div>
            {isAdmin && (
              <Link
                href="/admin/submissions"
                onClick={() => setOpen(false)}
                className="text-xs font-extrabold text-indigo-600 hover:underline shrink-0"
              >
                Tất cả →
              </Link>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Đang tải thông báo...
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-500">
                  {isAdmin
                    ? "Chưa có bài nộp tự luận nào."
                    : "Chưa có thông báo chấm bài tự luận nào."}
                </p>
              </div>
            ) : (
              items.map((a) => {
                const isGraded = a.gradingStatus === "graded";
                const unreadForStudent =
                  !isAdmin && isGraded && a.studentSeenGrade !== true;
                const href = isAdmin
                  ? `/admin/submissions/${a.id}/grade`
                  : `/my-attempts/${a.id}`;

                return (
                  <Link
                    key={a.id}
                    href={href}
                    onClick={() => handleStudentOpen(a)}
                    className={cn(
                      "block px-4 py-3.5 hover:bg-indigo-50/40 transition-colors",
                      (isAdmin && !isGraded) || unreadForStudent
                        ? "bg-indigo-50/30"
                        : "bg-white"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                          isGraded
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        )}
                      >
                        {isGraded ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : isAdmin ? (
                          <FilePenLine className="w-4 h-4" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {isAdmin
                              ? `${a.userName || "Học viên"} đã nộp bài`
                              : isGraded
                              ? "Bài tự luận đã được chấm!"
                              : "Đã nộp bài tự luận"}
                          </p>
                          {((isAdmin && !isGraded) || unreadForStudent) && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-600 truncate">
                          {a.examTitle}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                          <span className="text-slate-400">
                            {formatDateTime(a.gradedAt || a.submittedAt)}
                          </span>
                          {isGraded ? (
                            <span className="font-extrabold text-emerald-700">
                              {a.earnedScore !== undefined && a.maxScore
                                ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}đ`
                                : `${a.score}%`}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                              <Sparkles className="w-3 h-3" />
                              {isAdmin ? "Chấm ngay" : "Chờ GV duyệt"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 text-center">
            <Link
              href={isAdmin ? "/admin/submissions" : "/chuc-nang/lich-su-lam-bai"}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-600 hover:text-indigo-700"
            >
              <span>
                {isAdmin ? "Mở trung tâm Quản lý nộp bài" : "Xem toàn bộ lịch sử làm bài"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
