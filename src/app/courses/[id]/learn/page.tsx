"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  FileText,
  FileCheck2,
  Download,
  Lock,
  PlayCircle,
  BookOpen,
  ExternalLink,
  Zap,
} from "lucide-react";
import {
  getCourseById,
  listLessonsByCourse,
  getEnrollment,
  toggleLessonCompletion,
  getExamById,
} from "@/lib/firestore-service";
import { useAuth } from "@/context/AuthContext";
import { ShareButton } from "@/components/ShareButton";
import { getEmbedVideoUrl, formatDuration, cn } from "@/lib/utils";
import type { Course, Lesson, Enrollment, Exam } from "@/types";

export default function CourseLearnPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const courseId = params.id;
  const initialLessonId = searchParams.get("lessonId");

  const { user, isAdmin } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>("");
  const [attachedExam, setAttachedExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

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
          const found = initialLessonId && l.find((item) => item.id === initialLessonId);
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

  const canAccessCourse = Boolean(
    course?.allowGuestAccess || enrollment || isAdmin
  );
  const canAccessLesson = Boolean(
    canAccessCourse || activeLesson?.isFreePreview
  );

  const isCompleted = Boolean(
    activeLesson && enrollment?.completedLessonIds?.includes(activeLesson.id)
  );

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
      <div className="space-y-4">
        <div className="h-12 w-64 rounded-xl bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-[480px] rounded-3xl bg-slate-200 animate-pulse" />
          <div className="lg:col-span-4 h-[480px] rounded-3xl bg-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
        <p className="font-bold text-slate-800">Không tìm thấy khoá học này.</p>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
        >
          Về danh sách khoá học
        </Link>
      </div>
    );
  }

  const embedUrl = getEmbedVideoUrl(activeLesson?.videoUrl);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/courses/${course.id}`}
            className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 shrink-0"
            title="Quay lại thông tin khoá học"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-extrabold text-base sm:text-lg text-slate-900 truncate">
              {course.title}
            </h1>
            {enrollment ? (
              <p className="text-xs font-semibold text-emerald-700">
                Tiến độ: {enrollment.progressPercent || 0}% ({enrollment.completedLessonIds?.length || 0}/{lessons.length} bài)
              </p>
            ) : course.allowGuestAccess ? (
              <p className="text-xs font-semibold text-indigo-600 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                Chế độ học ngay không cần đăng nhập
              </p>
            ) : null}
          </div>
        </div>
        <ShareButton title={course.title} size="sm" />
      </div>

      {lessons.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-800">Khoá học chưa có bài học nào.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Learning Content */}
          <div className="lg:col-span-8 space-y-5">
            {!canAccessLesson ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
                <Lock className="w-12 h-12 text-slate-400 mx-auto" />
                <h2 className="text-xl font-extrabold text-slate-900">
                  Bài học này yêu cầu đăng ký khoá học
                </h2>
                <p className="text-slate-600 max-w-md mx-auto">
                  Hãy đăng nhập bằng Google và đăng ký khoá học để mở khoá toàn bộ bài giảng và lưu tiến độ.
                </p>
                <Link
                  href={`/courses/${course.id}`}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold text-base hover:bg-indigo-700"
                >
                  Đăng ký học ngay
                </Link>
              </div>
            ) : (
              activeLesson && (
                <>
                  {/* Video Player */}
                  {activeLesson.videoUrl && (
                    <div className="bg-slate-950 rounded-3xl overflow-hidden shadow-md aspect-video">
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

                  {/* Lesson Header & Actions */}
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 space-y-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        {activeLesson.chapterTitle && (
                          <span className="inline-block text-xs font-bold uppercase tracking-wider text-indigo-600">
                            {activeLesson.chapterTitle}
                          </span>
                        )}
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                          {activeLesson.title}
                        </h2>
                        {activeLesson.description && (
                          <p className="text-slate-600 text-sm sm:text-base">
                            {activeLesson.description}
                          </p>
                        )}
                      </div>

                      {user && (
                        <button
                          type="button"
                          disabled={toggling}
                          onClick={handleToggleComplete}
                          className={cn(
                            "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors shrink-0 cursor-pointer",
                            isCompleted
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs"
                          )}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isCompleted ? "Đã hoàn thành" : "Đánh dấu hoàn thành"}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Lesson Content Notes */}
                    {activeLesson.content && (
                      <div className="pt-4 border-t border-slate-100 prose prose-slate max-w-none">
                        <h3 className="text-base font-bold text-slate-900 mb-2">
                          Nội dung & Ghi chú bài học
                        </h3>
                        <div className="text-slate-700 leading-relaxed whitespace-pre-line text-[15px]">
                          {activeLesson.content}
                        </div>
                      </div>
                    )}

                    {/* Attached Document */}
                    {activeLesson.documentUrl && (
                      <div className="pt-4 border-t border-slate-100">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-blue-50/80 border border-blue-200">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-sm truncate">
                                {activeLesson.documentName || "Tài liệu bài học"}
                              </p>
                              <p className="text-xs text-slate-600">
                                Tài liệu đính kèm cho bài giảng này
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={activeLesson.documentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                              <span>Mở tài liệu</span>
                            </a>
                            <a
                              href={activeLesson.documentUrl}
                              download
                              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-blue-700 border border-blue-200 font-bold text-sm hover:bg-blue-50 transition-colors"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Attached Exam */}
                    {attachedExam && (
                      <div className="pt-4 border-t border-slate-100">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
                          <div className="flex items-start gap-3.5">
                            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <FileCheck2 className="w-6 h-6" />
                            </div>
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                Đề kiểm tra gắn với bài học
                              </span>
                              <h3 className="font-extrabold text-base text-slate-900 mt-0.5">
                                {attachedExam.title}
                              </h3>
                              <p className="text-xs text-slate-600 mt-1">
                                {attachedExam.questionCount || attachedExam.questions?.length || 0} câu hỏi •{" "}
                                {formatDuration(attachedExam.durationMinutes)}
                              </p>
                            </div>
                          </div>
                          <Link
                            href={`/exams/${attachedExam.id}`}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-colors shrink-0 shadow-xs"
                          >
                            <span>Làm đề ngay</span>
                            <ArrowRight className="w-4 h-4" />
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Prev / Next Lesson Navigation */}
                    <div className="pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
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
                        <span>Bài trước</span>
                      </button>

                      <button
                        type="button"
                        disabled={activeIndex >= lessons.length - 1}
                        onClick={() =>
                          activeIndex < lessons.length - 1 &&
                          setActiveLessonId(lessons[activeIndex + 1].id)
                        }
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                      >
                        <span>Bài tiếp theo</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )
            )}
          </div>

          {/* Lesson Playlist Sidebar */}
          <aside className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs lg:sticky lg:top-6">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-extrabold text-slate-900">
                Danh sách bài học ({lessons.length})
              </h3>
            </div>
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
              {lessons.map((lesson, idx) => {
                const isCurrent = lesson.id === activeLessonId;
                const done = enrollment?.completedLessonIds?.includes(lesson.id);
                const unlocked = canAccessCourse || lesson.isFreePreview;

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setActiveLessonId(lesson.id)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer",
                      isCurrent
                        ? "bg-indigo-50 border-l-4 border-indigo-600"
                        : "hover:bg-slate-50"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4 text-slate-400" />
                      ) : isCurrent ? (
                        <PlayCircle className="w-5 h-5 text-indigo-600" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-sm font-bold leading-snug",
                          isCurrent ? "text-indigo-700" : "text-slate-800"
                        )}
                      >
                        {idx + 1}. {lesson.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                        {lesson.durationMinutes > 0 && (
                          <span>{formatDuration(lesson.durationMinutes)}</span>
                        )}
                        {lesson.examId && (
                          <span className="text-emerald-600 font-semibold">
                            • Có đề thi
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
