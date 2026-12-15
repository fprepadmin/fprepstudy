"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Flame,
  Trophy,
  BookOpen,
  FileCheck2,
  ArrowRight,
  PlayCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Clock,
  Zap,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  listUserEnrollments,
  listUserExamAttempts,
  listCourses,
  listExams,
} from "@/lib/firestore-service";
import {
  buildStudyStats,
  recordDailyActivity,
} from "@/lib/study-activity";
import { StudyHeatmap } from "@/components/StudyHeatmap";
import { ExamCard } from "@/components/ExamCard";
import { buildExamAttemptSummaryMap } from "@/lib/exam-stats";
import { formatDateTime, cn } from "@/lib/utils";
import { formatScoreNumber } from "@/lib/constants";
import type { Course, Enrollment, Exam, ExamAttempt } from "@/types";

export function StudentDashboardHome() {
  const { user, profile, isAdmin } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    recordDailyActivity(user.uid, 1);

    let mounted = true;
    Promise.all([
      listUserEnrollments(user.uid),
      listUserExamAttempts(user.uid),
      listCourses(true),
      listExams(true),
    ])
      .then(([enr, att, c, ex]) => {
        if (!mounted) return;
        setEnrollments(enr);
        setAttempts(att);
        setCourses(c);
        setExams(ex);
      })
      .catch(console.error)
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [user]);

  const studyStats = useMemo(
    () => buildStudyStats(user?.uid || "", attempts, enrollments),
    [user?.uid, attempts, enrollments]
  );

  const avgScorePercent = useMemo(() => {
    if (attempts.length === 0) return 0;
    const sum = attempts.reduce((acc, a) => acc + (a.score || 0), 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const attemptSummaryMap = useMemo(
    () => buildExamAttemptSummaryMap(attempts),
    [attempts]
  );

  const enrolledCourseItems = useMemo(() => {
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    return enrollments
      .map((e) => {
        const course = courseMap.get(e.courseId);
        return course ? { enrollment: e, course } : null;
      })
      .filter(Boolean) as { enrollment: Enrollment; course: Course }[];
  }, [enrollments, courses]);

  const firstName = (profile?.displayName || user?.displayName || "bạn")
    .split(" ")
    .slice(-1)[0];

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Chào buổi sáng";
    if (h < 18) return "Chào buổi chiều";
    return "Chào buổi tối";
  })();

  return (
    <div className="space-y-8">
      {/* 1. Personal Workspace Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-xs font-bold text-indigo-700">
              <Sparkles className="w-3.5 h-3.5" />
              Góc học tập cá nhân
            </span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                <ShieldCheck className="w-3.5 h-3.5" />
                Quản trị viên
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {greeting}, <span className="text-gradient">{firstName}</span>!
          </h1>
          <p className="text-sm text-slate-500">
            Giữ vững chuỗi học mỗi ngày và chinh phục mục tiêu điểm số của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/exams"
            className="shine inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-soft hover:brightness-105 transition-all"
          >
            <Zap className="w-4 h-4 fill-white" />
            Luyện đề mới
          </Link>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white border border-slate-200 text-slate-800 font-bold text-sm shadow-soft hover:border-indigo-300 hover:text-indigo-700 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            Khoá học
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-slate-900 text-white font-bold text-sm shadow-soft hover:bg-slate-800 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Quản trị Admin
            </Link>
          )}
        </div>
      </section>

      {/* 2. Streak Card + KPI Stats Bento */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Streak Flame Card */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-lift flex flex-col justify-between gap-6">
          <div className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-amber-500/25 blur-3xl animate-blob" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-indigo-500/25 blur-3xl" />

          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
                <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
                Chuỗi học liên tiếp
              </span>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="font-display text-5xl font-bold tracking-tight tabular-nums">
                  {studyStats.currentStreak}
                </span>
                <span className="text-base font-bold text-slate-300">ngày</span>
              </div>
              <p className="text-xs text-slate-300">
                Kỷ lục cao nhất:{" "}
                <strong className="text-amber-300">
                  {studyStats.longestStreak} ngày
                </strong>
              </p>
            </div>

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-[0_10px_28px_-6px_rgba(245,158,11,0.65)] animate-float">
              <Flame className="w-9 h-9 text-white fill-white" />
            </div>
          </div>

          {/* 7-Day Week Check-in Strip */}
          <div className="relative space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>Tuần này</span>
              <span className="text-emerald-300">
                {studyStats.weekDays.filter((d) => d.active).length}/7 ngày
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {studyStats.weekDays.map((d) => (
                <div
                  key={d.dateKey}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div
                    className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center transition-all",
                      d.active
                        ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm"
                        : "bg-white/10 text-slate-400",
                      d.isToday && "ring-2 ring-white ring-offset-2 ring-offset-slate-900"
                    )}
                  >
                    {d.active ? (
                      <Flame className="w-4 h-4 fill-white" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-[11px] font-bold",
                      d.isToday ? "text-white" : "text-slate-400"
                    )}
                  >
                    {d.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4 KPI Stat Cards */}
        <div className="lg:col-span-7 grid grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Điểm trung bình
              </span>
              <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
                {loading ? "—" : `${avgScorePercent}%`}
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-1">
                Trên {attempts.length} lượt làm đề
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Đề thi đã làm
              </span>
              <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
                {loading ? "—" : attempts.length}
              </p>
              <p className="text-xs font-semibold text-emerald-600 mt-1">
                {attempts.filter((a) => a.passed).length} bài đạt yêu cầu
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Khoá học của tôi
              </span>
              <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
                {loading ? "—" : enrollments.length}
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-1">
                Khoá học đang theo học
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Ngày tích cực
              </span>
              <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Trophy className="w-5 h-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
                {studyStats.totalActiveDays}
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-1">
                Tổng ngày đã vào học
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Study Activity Heatmap */}
      <StudyHeatmap
        activityMap={studyStats.activityMap}
        totalActiveDays={studyStats.totalActiveDays}
        totalActivities={studyStats.totalActivities}
      />

      {/* 4. Continue Learning + Recent Exam Attempts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Enrolled Courses */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-soft space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Tiếp tục học tập
              </h2>
              <p className="text-xs text-slate-500">
                Các khoá học bạn đã đăng ký
              </p>
            </div>
            <Link
              href="/my-courses"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : enrolledCourseItems.length > 0 ? (
            <div className="space-y-3">
              {enrolledCourseItems.slice(0, 4).map(({ enrollment, course }) => (
                <div
                  key={enrollment.id}
                  className="group rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-200 hover:bg-indigo-50/20 transition-all"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                        {course.category}
                      </span>
                      <span className="text-xs font-bold text-emerald-600">
                        {enrollment.progressPercent || 0}% hoàn thành
                      </span>
                    </div>
                    <h3 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                      {course.title}
                    </h3>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                        style={{ width: `${enrollment.progressPercent || 0}%` }}
                      />
                    </div>
                  </div>
                  <Link
                    href={`/courses/${course.id}/learn${
                      enrollment.lastLessonId
                        ? `?lessonId=${enrollment.lastLessonId}`
                        : ""
                    }`}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 text-white font-bold text-xs sm:text-sm hover:bg-indigo-700 shrink-0"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Học tiếp
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                Bạn chưa đăng ký khoá học nào
              </p>
              <Link
                href="/courses"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700"
              >
                Khám phá khoá học ngay <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Recent Exam Attempts */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-soft space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Lịch sử luyện đề
              </h2>
              <p className="text-xs text-slate-500">Các bài làm gần nhất</p>
            </div>
            <Link
              href="/my-attempts"
              className="text-xs font-bold text-emerald-600 hover:text-emerald-800 inline-flex items-center gap-1"
            >
              Xem hết <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : attempts.length > 0 ? (
            <div className="space-y-2.5">
              {attempts.slice(0, 5).map((a) => (
                <Link
                  key={a.id}
                  href={`/exams/${a.examId}`}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/30 transition-all"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {a.examTitle}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(a.submittedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-xl text-xs font-extrabold",
                        a.passed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-700"
                      )}
                    >
                      {a.earnedScore !== undefined && a.maxScore
                        ? `${formatScoreNumber(a.earnedScore)}/${formatScoreNumber(a.maxScore)}`
                        : `${a.score}%`}
                    </span>
                    {a.passed && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center space-y-3">
              <FileCheck2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                Chưa có lượt làm đề nào
              </p>
              <Link
                href="/exams"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
              >
                Làm đề đầu tiên <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 5. Recommended Exams */}
      {exams.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
                Gợi ý hôm nay
              </span>
              <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
                Đề thi luyện tập đề xuất
              </h2>
            </div>
            <Link
              href="/exams"
              className="text-sm font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {exams.slice(0, 3).map((exam) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                attemptSummary={attemptSummaryMap.get(exam.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
