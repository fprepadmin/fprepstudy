"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  FileCheck2,
  Download,
  Lock,
  PlayCircle,
  BookOpen,
  ExternalLink,
  Zap,
  Clock,
  HelpCircle,
  Award,
  Sparkles,
  Video,
} from "lucide-react";
import {
  getCourseById,
  listLessonsByCourse,
  getEnrollment,
  toggleLessonCompletion,
  markLessonCompleted,
  getExamById,
  listUserExamAttempts,
} from "@/lib/firestore-service";
import {
  buildExamAttemptSummaryMap,
  readGuestExamAttempts,
} from "@/lib/exam-stats";
import { useAuth } from "@/context/AuthContext";
import { ShareButton } from "@/components/ShareButton";
import { FprepLoader } from "@/components/FprepLoader";
import { optimizeImageUrl } from "@/lib/cloudinary";
import { formatScoreNumber } from "@/lib/constants";
import { getEmbedVideoUrl, formatDuration, cn } from "@/lib/utils";
import type { Course, Lesson, Enrollment, Exam, ExamAttempt } from "@/types";

export function CourseLearnClient({ courseId }: { courseId: string }) {
  const searchParams = useSearchParams();
  const initialLessonId = searchParams.get("lessonId");

  const { user, isAdmin } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>("");
  const [attachedExam, setAttachedExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [userAttempts, setUserAttempts] = useState<ExamAttempt[]>([]);
  const [studySeconds, setStudySeconds] = useState(0);
  const [autoCompletedToast, setAutoCompletedToast] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (user) {
      listUserExamAttempts(user.uid)
        .then(setUserAttempts)
        .catch(() => setUserAttempts([]));
    } else {
      setUserAttempts(readGuestExamAttempts());
    }
  }, [user]);

  const examSummaryMap = useMemo(
    () => buildExamAttemptSummaryMap(userAttempts),
    [userAttempts]
  );

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [c, l] = await Promise.all([
          getCourseById(courseId),
          listLessonsByCourse(courseId),
        ]);
        if (!mounted) return;
        setCourse(c);
        setLessons(l);

        if (l.length > 0) {
          const found =
            initialLessonId && l.find((item) => item.id === initialLessonId);
          setActiveLessonId(found ? found.id : l[0].id);
        }

        if (user && c) {
          const enr = await getEnrollment(user.uid, c.id);
          if (mounted) setEnrollment(enr);
        }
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
  }, [courseId, initialLessonId, user]);

  const activeIndex = useMemo(
    () => lessons.findIndex((l) => l.id === activeLessonId),
    [lessons, activeLessonId]
  );
  const activeLesson = activeIndex >= 0 ? lessons[activeIndex] : null;

  useEffect(() => {
    let mounted = true;
    if (activeLesson?.examId) {
      getExamById(activeLesson.examId)
        .then((ex) => {
          if (mounted) setAttachedExam(ex);
        })
        .catch(() => {
          if (mounted) setAttachedExam(null);
        });
    } else {
      setAttachedExam(null);
    }
    return () => {
      mounted = false;
    };
  }, [activeLesson?.examId]);

  const availableSubjects = useMemo(() => {
    const map = new Map<string, number>();
    lessons.forEach((l) => {
      if (l.subject?.trim()) {
        const s = l.subject.trim();
        map.set(s, (map.get(s) || 0) + 1);
      }
    });
    return Array.from(map.entries());
  }, [lessons]);

  const visibleLessons = useMemo(() => {
    if (selectedSubject === "all") return lessons;
    return lessons.filter((l) => l.subject?.trim() === selectedSubject);
  }, [lessons, selectedSubject]);

  const canAccessCourse = Boolean(
    (!course?.requireAccessCode && course?.allowGuestAccess) ||
      (user && (enrollment || isAdmin))
  );
  // Strict login/code gate: if course requires login or access code, NO guest free-preview bypass
  const canAccessLesson = Boolean(
    canAccessCourse ||
      (!course?.requireAccessCode &&
        course?.allowGuestAccess &&
        activeLesson?.isFreePreview)
  );

  const isCompleted = Boolean(
    activeLesson && enrollment?.completedLessonIds?.includes(activeLesson.id)
  );

  const isExamPrep = course?.courseType === "exam_prep";
  const completedCount = enrollment?.completedLessonIds?.length || 0;
  const progressPercent =
    lessons.length > 0
      ? Math.round((completedCount / lessons.length) * 100)
      : 0;

  // Auto-tick completion after > 5 minutes (300s) of active study in standard courses
  const AUTO_COMPLETE_SECONDS = 300;
  useEffect(() => {
    setStudySeconds(0);
    setAutoCompletedToast(null);
  }, [activeLesson?.id]);

  useEffect(() => {
    if (
      !user ||
      !course ||
      !activeLesson ||
      !canAccessLesson ||
      isExamPrep ||
      isCompleted
    ) {
      return;
    }

    let elapsed = 0;
    let triggered = false;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      elapsed += 1;
      setStudySeconds(elapsed);

      if (elapsed >= AUTO_COMPLETE_SECONDS && !triggered) {
        triggered = true;
        clearInterval(interval);
        markLessonCompleted(user.uid, course.id, activeLesson.id, lessons.length)
          .then((updated) => {
            setEnrollment(updated);
            setAutoCompletedToast(
              `Đã tự động đánh dấu hoàn thành "${activeLesson.title}" sau 5 phút học!`
            );
          })
          .catch((err) => {
            console.warn("Auto-complete after 5m failed:", err);
          });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    user,
    course,
    activeLesson,
    canAccessLesson,
    isExamPrep,
    isCompleted,
    lessons.length,
  ]);

  const handleToggleComplete = async () => {
    if (!user || !course || !activeLesson) return;
    setToggling(true);
    try {
      const updated = await toggleLessonCompletion(
        user.uid,
        course.id,
        activeLesson.id,
        lessons.length
      );
      setEnrollment(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <FprepLoader
        fullscreen
        subtext="Đang mở không gian học tập cho bạn nè..."
      />
    );
  }

  if (!course) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 shadow-soft">
        <p className="font-bold text-slate-800">Không tìm thấy khoá học này.</p>
        <Link
          href="/chuc-nang/khoa-hoc"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
        >
          Về danh sách khoá học
        </Link>
      </div>
    );
  }

  const embedUrl = getEmbedVideoUrl(activeLesson?.videoUrl);
  const isQuizizzMode = activeLesson?.examMode === "quizizz";
  const attachedExamHref =
    attachedExam && activeLesson
      ? isQuizizzMode
        ? `/exams/${attachedExam.id}?mode=quizizz&courseId=${course.id}&lessonId=${activeLesson.id}`
        : `/exams/${attachedExam.id}?courseId=${course.id}&lessonId=${activeLesson.id}`
      : "";

  return (
    <div className="space-y-5">
      {/* Sleek Top Course Header Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 px-5 py-4 shadow-soft flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Link
            href={`/courses/${course.id}`}
            className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 hover:bg-indigo-600 hover:text-white flex items-center justify-center transition-colors shrink-0"
            title="Quay lại thông tin khoá học"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-full text-[11px] font-extrabold",
                  isExamPrep
                    ? "bg-amber-100 text-amber-800"
                    : "bg-indigo-100 text-indigo-700"
                )}
              >
                {isExamPrep ? "Khoá luyện đề" : "Khoá học"}
              </span>
              {course.category && (
                <span className="text-xs font-bold text-slate-500">
                  {course.category}
                </span>
              )}
            </div>
            <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 truncate mt-0.5">
              {course.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {enrollment ? (
            <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200/80">
              <div className="w-20 h-2 rounded-full bg-emerald-200/70 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-emerald-800">
                {completedCount}/{lessons.length} ({progressPercent}%)
              </span>
            </div>
          ) : course.allowGuestAccess ? (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-extrabold">
              <Zap className="w-3.5 h-3.5 fill-emerald-500 text-emerald-500" />
              Học ngay không cần đăng nhập
            </span>
          ) : null}

          <ShareButton
            title={course.title}
            text={course.shortDescription || course.description}
            size="sm"
          />
        </div>
      </div>

      {lessons.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-soft">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-800">
            Khoá học chưa có nội dung nào.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Main Learning Studio (8 cols) */}
          <div className="lg:col-span-8 space-y-5">
            {!canAccessLesson ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4 shadow-soft">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8 text-slate-400" />
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {course.requireAccessCode
                    ? "Khoá học này yêu cầu mã kích hoạt"
                    : "Nội dung này yêu cầu đăng ký khoá học"}
                </h2>
                <p className="text-slate-600 max-w-md mx-auto text-sm">
                  {course.requireAccessCode
                    ? "Hãy quay lại trang khoá học và nhập đúng mã kích hoạt để mở khoá toàn bộ bài giảng và đề luyện."
                    : "Hãy đăng nhập bằng Google và đăng ký khoá học để mở khoá toàn bộ bài giảng, đề luyện và lưu tiến độ."}
                </p>
                <Link
                  href={`/courses/${course.id}`}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-glow"
                >
                  {course.requireAccessCode
                    ? "Nhập mã kích hoạt ngay"
                    : "Đăng ký học ngay"}
                </Link>
              </div>
            ) : (
              activeLesson && (
                <>
                  {/* 1. VIDEO PLAYER (when lesson has video) */}
                  {activeLesson.videoUrl && (
                    <div className="bg-slate-950 rounded-3xl overflow-hidden shadow-lift aspect-video border border-slate-800">
                      {embedUrl ? (
                        <iframe
                          src={embedUrl}
                          title={activeLesson.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          key={activeLesson.videoUrl}
                          src={activeLesson.videoUrl}
                          controls
                          className="w-full h-full"
                        />
                      )}
                    </div>
                  )}

                  {/* 2. FEATURED EXAM HERO BANNER (when exam is attached & no video — looks super sleek!) */}
                  {attachedExam && !activeLesson.videoUrl && (
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white p-6 sm:p-8 shadow-lift border border-indigo-500/20">
                      <div className="pointer-events-none absolute inset-0 bg-dot-grid-white opacity-15" />
                      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/25 blur-3xl" />
                      <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-emerald-500/20 blur-3xl" />

                      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-3.5 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold",
                                isQuizizzMode
                                  ? "bg-violet-500/25 border-violet-400/40 text-violet-200"
                                  : "bg-emerald-500/20 border-emerald-400/30 text-emerald-300"
                              )}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {isQuizizzMode
                                ? `Đề #${activeIndex + 1} · Ôn tập Quizizz (hiện kết quả ngay)`
                                : `Đề #${activeIndex + 1} · Làm online chấm điểm ngay`}
                            </span>
                            {activeLesson.chapterTitle && (
                              <span className="px-3 py-1 rounded-full bg-white/10 text-indigo-100 text-xs font-bold">
                                {activeLesson.chapterTitle}
                              </span>
                            )}
                          </div>

                          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
                            {activeLesson.title}
                          </h2>

                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-sm text-xs font-bold text-indigo-100">
                              <HelpCircle className="w-4 h-4 text-emerald-400" />
                              {attachedExam.questionCount ||
                                attachedExam.questions?.length ||
                                0}{" "}
                              câu hỏi
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-sm text-xs font-bold text-indigo-100">
                              <Clock className="w-4 h-4 text-sky-400" />
                              {formatDuration(attachedExam.durationMinutes)}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-sm text-xs font-bold text-indigo-100">
                              <Award className="w-4 h-4 text-amber-400" />
                              Thang {formatScoreNumber(attachedExam.maxScore || 10)}đ
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                              href={attachedExamHref}
                              className={cn(
                                "shine inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl text-white font-extrabold text-sm sm:text-base shadow-lg hover:brightness-110 transition-all",
                                isQuizizzMode
                                  ? "bg-gradient-to-r from-violet-500 to-indigo-500 shadow-violet-600/30"
                                  : "bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-600/30"
                              )}
                            >
                              <Zap className="w-5 h-5 fill-white" />
                              <span>
                                {isQuizizzMode
                                  ? "Bắt đầu ôn tập Quizizz"
                                  : "Bắt đầu làm đề ngay"}
                              </span>
                              <ArrowRight className="w-4 h-4" />
                            </Link>

                            {user && (
                              <button
                                type="button"
                                disabled={toggling}
                                onClick={handleToggleComplete}
                                className={cn(
                                  "inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl font-bold text-xs sm:text-sm transition-colors cursor-pointer",
                                  isCompleted
                                    ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                                    : "bg-white/10 text-white hover:bg-white/20 border border-white/15"
                                )}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {isCompleted ? "Đã hoàn thành" : "Đánh dấu đã làm"}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {(attachedExam.thumbnailUrl || course.thumbnailUrl) && (
                          <div className="hidden md:block w-56 aspect-video rounded-2xl overflow-hidden border border-white/15 shadow-lg shrink-0 bg-slate-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={optimizeImageUrl(
                                attachedExam.thumbnailUrl || course.thumbnailUrl,
                                { width: 560, height: 315, crop: "fill" }
                              )}
                              alt={activeLesson.title}
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 3. DETAILS, DOCUMENTS & ATTACHED EXAM (when video is present) */}
                  <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 space-y-5 shadow-soft">
                    {/* Show standard lesson title block if there's a video or no exam hero */}
                    {(activeLesson.videoUrl || !attachedExam) && (
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {activeLesson.partTitle && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                                {activeLesson.partTitle}
                              </span>
                            )}
                            {activeLesson.chapterTitle && (
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                {activeLesson.chapterTitle}
                              </span>
                            )}
                          </div>
                          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                            {activeLesson.title}
                          </h2>
                          {activeLesson.description && (
                            <p className="text-slate-600 text-sm sm:text-base">
                              {activeLesson.description}
                            </p>
                          )}
                        </div>

                        {user && (
                          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={toggling}
                              onClick={handleToggleComplete}
                              className={cn(
                                "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer",
                                isCompleted
                                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                  : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs"
                              )}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                {isCompleted
                                  ? "Đã hoàn thành"
                                  : "Đánh dấu hoàn thành"}
                              </span>
                            </button>
                            {!isExamPrep && !isCompleted && studySeconds > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                                <Clock className="w-3 h-3 text-indigo-500" />
                                Tự động hoàn thành sau 5p (
                                {String(Math.floor(studySeconds / 60)).padStart(2, "0")}:
                                {String(studySeconds % 60).padStart(2, "0")} / 05:00)
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {autoCompletedToast && (
                      <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{autoCompletedToast}</span>
                      </div>
                    )}

                    {/* Lesson Content Notes */}
                    {activeLesson.content && (
                      <div className="pt-2 space-y-2">
                        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                          Ghi chú &amp; Hướng dẫn
                        </h3>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-slate-700 leading-relaxed whitespace-pre-line text-sm sm:text-[15px]">
                          {activeLesson.content}
                        </div>
                      </div>
                    )}

                    {/* Attached Document (PDF / Đề bản in / Đáp án) */}
                    {activeLesson.documentUrl && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50/60 border border-sky-200/80">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                              {isExamPrep
                                ? "File đề PDF / Đáp án chi tiết"
                                : "Tài liệu bài giảng"}
                            </span>
                            <p className="font-bold text-slate-900 text-sm sm:text-base truncate">
                              {activeLesson.documentName || "Tài liệu đính kèm"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={activeLesson.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 transition-colors shadow-xs"
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>Xem tài liệu</span>
                          </a>
                          <a
                            href={activeLesson.documentUrl}
                            download
                            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white text-blue-700 border border-blue-200 hover:bg-blue-50 transition-colors"
                            title="Tải xuống"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Attached Exam card when Video IS also present */}
                    {attachedExam && activeLesson.videoUrl && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200">
                        <div className="flex items-start gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <FileCheck2 className="w-6 h-6" />
                          </div>
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                              Đề kiểm tra gắn với bài học
                            </span>
                            <h3 className="font-extrabold text-base text-slate-900 mt-0.5">
                              {attachedExam.title}
                            </h3>
                            <p className="text-xs font-semibold text-slate-600 mt-1">
                              {attachedExam.questionCount ||
                                attachedExam.questions?.length ||
                                0}{" "}
                              câu hỏi •{" "}
                              {formatDuration(attachedExam.durationMinutes)} •
                              Thang{" "}
                              {formatScoreNumber(attachedExam.maxScore || 10)}đ
                            </p>
                            {(() => {
                              const sum = examSummaryMap.get(attachedExam.id);
                              if (!sum) return null;
                              return (
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                                    Cao nhất: {formatScoreNumber(sum.bestEarnedScore)}/
                                    {formatScoreNumber(sum.bestMaxScore)}đ
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[11px] font-extrabold">
                                    Gần nhất: {formatScoreNumber(sum.latestEarnedScore)}/
                                    {formatScoreNumber(sum.latestMaxScore)}đ
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-500">
                                    ({sum.attemptCount} lần)
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                        <Link
                          href={attachedExamHref}
                          className={cn(
                            "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-bold text-sm transition-colors shrink-0 shadow-xs",
                            isQuizizzMode
                              ? "bg-violet-600 hover:bg-violet-700"
                              : "bg-emerald-600 hover:bg-emerald-700"
                          )}
                        >
                          <span>
                            {isQuizizzMode ? "Ôn tập Quizizz" : "Làm đề ngay"}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    )}

                    {/* Prev / Next Navigation */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={activeIndex <= 0}
                        onClick={() =>
                          activeIndex > 0 &&
                          setActiveLessonId(lessons[activeIndex - 1].id)
                        }
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white font-bold text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>{isExamPrep ? "Đề trước" : "Bài trước"}</span>
                      </button>

                      <span className="text-xs font-bold text-slate-400">
                        {activeIndex + 1} / {lessons.length}
                      </span>

                      <button
                        type="button"
                        disabled={activeIndex >= lessons.length - 1}
                        onClick={() =>
                          activeIndex < lessons.length - 1 &&
                          setActiveLessonId(lessons[activeIndex + 1].id)
                        }
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 disabled:opacity-40 cursor-pointer shadow-xs"
                      >
                        <span>
                          {isExamPrep ? "Đề tiếp theo" : "Bài tiếp theo"}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )
            )}
          </div>

          {/* RIGHT: Upgraded Playlist Sidebar (4 cols) */}
          <aside className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-soft lg:sticky lg:top-6">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-slate-900">
                  {isExamPrep ? "Danh sách đề luyện" : "Danh sách bài học"}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-extrabold">
                  {visibleLessons.length}
                </span>
              </div>
              {availableSubjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSubject("all")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer",
                      selectedSubject === "all"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    Tất cả
                  </button>
                  {availableSubjects.map(([subj, count]) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        setSelectedSubject(subj);
                        const firstInSubj = lessons.find(
                          (l) => l.subject?.trim() === subj
                        );
                        if (firstInSubj) setActiveLessonId(firstInSubj.id);
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer",
                        selectedSubject === subj
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                      )}
                    >
                      {subj} ({count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="max-h-[68vh] overflow-y-auto p-2.5 space-y-1.5">
              {visibleLessons.map((lesson, idx) => {
                const isCurrent = lesson.id === activeLessonId;
                const done = enrollment?.completedLessonIds?.includes(lesson.id);
                const unlocked = Boolean(
                  canAccessCourse ||
                    (course.allowGuestAccess && lesson.isFreePreview)
                );

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setActiveLessonId(lesson.id)}
                    className={cn(
                      "w-full text-left p-3.5 rounded-2xl flex items-start gap-3 transition-all cursor-pointer border",
                      isCurrent
                        ? "bg-indigo-50/90 border-indigo-300 shadow-xs"
                        : "bg-white border-transparent hover:bg-slate-50 hover:border-slate-200"
                    )}
                  >
                    <div
                      className={cn(
                        "w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5",
                        done
                          ? "bg-emerald-100 text-emerald-700"
                          : !unlocked
                          ? "bg-slate-100 text-slate-400"
                          : isCurrent
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : isCurrent ? (
                        <PlayCircle className="w-4 h-4" />
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-sm font-bold leading-snug line-clamp-2",
                          isCurrent ? "text-indigo-800" : "text-slate-800"
                        )}
                      >
                        {lesson.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-bold">
                        {lesson.examId && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md",
                              lesson.examMode === "quizizz"
                                ? "bg-violet-50 text-violet-700"
                                : "bg-emerald-50 text-emerald-700"
                            )}
                          >
                            <FileCheck2 className="w-3 h-3" />
                            {lesson.examMode === "quizizz"
                              ? "Quizizz"
                              : "Đề online"}
                          </span>
                        )}
                        {lesson.videoUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                            <Video className="w-3 h-3" />
                            {isExamPrep ? "Video giải" : "Video"}
                          </span>
                        )}
                        {lesson.documentUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-700">
                            <FileText className="w-3 h-3" />
                            PDF
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
